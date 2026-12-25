import {Injectable, Logger} from '@nestjs/common';
import {fetchWithTimeout} from '@pd/api-core';
import {LocalDate} from '@pd/contracts';
import {
  Amount,
  Converted,
  convertAll,
  DailyRates,
  rateRange,
} from './conversion';

/** Frankfurter: ECB reference rates by day, no API key (frankfurter.dev). */
const FRANKFURTER = 'https://api.frankfurter.dev/v1';
/** ExchangeRate-API's open access: today's rates of ~160 currencies, no API key. */
const OPEN_ER_API = 'https://open.er-api.com/v6/latest/EUR';
/** Central Bank of Russia: official RUB rates by day (XML, no API key). */
const CBR_DYNAMIC = 'https://www.cbr.ru/scripts/XML_dynamic.asp';
/** Frankfurter answers in a fraction of a second, but missed 10 s a few times around midnight. */
const TIMEOUT_MS = 20_000;
/** Past rates never change; today's are refreshed a few times a day. */
const LATEST_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_LIMIT = 100;

/**
 * Exchange rates for converting into the main currency. The ECB's daily rates (the rate of the
 * transaction's day, as accounting does) for the ~30 currencies it publishes; today's rate for the
 * others. Nothing is stored: rates are fetched per range and kept in memory.
 */
@Injectable()
export class ExchangeRatesService {
  private readonly logger = new Logger(ExchangeRatesService.name);
  private readonly daily = new Map<string, Promise<DailyRates>>();
  private supported: Promise<string[]> | null = null;
  private latest: {at: number; rates: Promise<Record<string, number>>} | null =
    null;

  async convert(amounts: Amount[], main: string): Promise<Converted> {
    const range = rateRange(amounts);
    if (!range) {
      return {values: [], approximate: [], missing: []};
    }
    const supported = new Set(await this.supportedCurrencies());
    const currencies = new Set([main, ...amounts.map(a => a.currency)]);
    currencies.delete('EUR');
    const exact = [...currencies].filter(c => supported.has(c)).sort();
    const others = [...currencies].filter(c => !supported.has(c));
    const [ecb, cbr, latest] = await Promise.all([
      exact.length ? this.dailyRates(range.from, range.to, exact) : new Map(),
      currencies.has('RUB') ? this.cbrRates(range.from, range.to) : new Map(),
      others.length ? this.latestRates() : {},
    ]);
    // The app's conversion works through EUR: first ECB (units per EUR), then
    // CBR (RUB per unit), converted to "units of currency per 1 EUR".
    const daily = new Map<LocalDate, Record<string, number>>(
      [...ecb].map(([day, values]) => [day, {...values}] as const),
    );
    for (const [day, rubRates] of cbr) {
      const eurRub = rubRates.EUR;
      if (!eurRub) {
        continue;
      }
      const values = daily.get(day) ?? {};
      values.RUB = eurRub;
      for (const [code, rubPerUnit] of Object.entries(rubRates)) {
        if (code !== 'RUB') {
          values[code] = Number(rubPerUnit) / eurRub;
        }
      }
      daily.set(day, values);
    }
    return convertAll(amounts, main, daily, latest);
  }

  /** The currencies with daily rates, EUR and RUB included. */
  supportedCurrencies(): Promise<string[]> {
    this.supported ??= this.get<Record<string, string>>(
      `${FRANKFURTER}/currencies`,
    )
      .then(names => [...new Set([...Object.keys(names), 'RUB'])].sort())
      .catch(error => {
        this.supported = null; // Try again next time.
        this.logger.warn(`Could not load the ECB currency list: ${error}`);
        return ['EUR', 'RUB'];
      });
    return this.supported;
  }

  private dailyRates(
    from: LocalDate,
    to: LocalDate,
    symbols: string[],
  ): Promise<DailyRates> {
    const key = `${from}..${to}:${symbols.join(',')}`;
    let rates = this.daily.get(key);
    if (!rates) {
      rates = this.get<{rates: Record<LocalDate, Record<string, number>>}>(
        `${FRANKFURTER}/${from}..${to}?base=EUR&symbols=${symbols.join(',')}`,
      )
        .then(body => new Map(Object.entries(body.rates)) as DailyRates)
        .catch(error => {
          this.daily.delete(key);
          this.logger.warn(`Could not load ECB rates ${key}: ${error}`);
          return new Map() as DailyRates;
        });
      if (this.daily.size >= CACHE_LIMIT) {
        this.daily.delete(this.daily.keys().next().value as string);
      }
      this.daily.set(key, rates);
    }
    return rates;
  }

  /** CBR XML_dynamic gives RUB per one unit of each currency for a range. */
  private cbrRates(
    from: LocalDate,
    to: LocalDate,
  ): Promise<Map<LocalDate, Record<string, number>>> {
    const key = `cbr:${from}..${to}`;
    let rates = this.daily.get(key);
    if (!rates) {
      const url = `${CBR_DYNAMIC}?date_req1=${from.replaceAll('-', '/')}&date_req2=${to.replaceAll('-', '/')}`;
      rates = this.getText(url)
        .then(xml => {
          const byDay = new Map<LocalDate, Record<string, number>>();
          for (const node of xml.match(/<Record\b[\s\S]*?<\/Record>/g) ?? []) {
            const date = node.match(/Date="(\d{2})\/(\d{2})\/(\d{4})"/);
            const code = node.match(/<CharCode>([A-Z]{3})<\/CharCode>/);
            const nominal = Number(node.match(/<Nominal>(\d+)<\/Nominal>/)?.[1] ?? 1);
            const value = Number(
              node
                .match(/<Value>([\d,]+)<\/Value>/)?.[1]
                ?.replace(',', '.'),
            );
            if (!date || !code || !Number.isFinite(value) || !nominal) {
              continue;
            }
            const day = `${date[3]}-${date[2]}-${date[1]}`;
            const values = byDay.get(day) ?? {};
            values[code[1]] = value / nominal;
            byDay.set(day, values);
          }
          return byDay;
        })
        .catch(error => {
          this.daily.delete(key);
          this.logger.warn(`Could not load CBR rates ${key}: ${error}`);
          return new Map() as DailyRates;
        });
      this.daily.set(key, rates);
    }
    return rates;
  }

  private latestRates(): Promise<Record<string, number>> {
    if (!this.latest || Date.now() - this.latest.at > LATEST_TTL_MS) {
      this.latest = {
        at: Date.now(),
        rates: this.get<{rates: Record<string, number>}>(OPEN_ER_API)
          .then(body => body.rates)
          .catch(error => {
            this.latest = null;
            this.logger.warn(`Could not load today's rates: ${error}`);
            return {};
          }),
      };
    }
    return this.latest.rates;
  }

  private async get<T>(url: string): Promise<T> {
    const response = await fetchWithTimeout(url, {}, TIMEOUT_MS);
    if (!response.ok) {
      throw new Error(`${response.status} from ${url}`);
    }
    return (await response.json()) as T;
  }

  private async getText(url: string): Promise<string> {
    const response = await fetchWithTimeout(url, {}, TIMEOUT_MS);
    if (!response.ok) {
      throw new Error(`${response.status} from ${url}`);
    }
    return response.text();
  }
}
