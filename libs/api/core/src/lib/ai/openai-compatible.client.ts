import {execFile} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readFile, rm, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {safeFetch} from '../net/outbound';

/** A message in Chat Completions format (OpenAI, DeepSeek, Ollama, etc.). */
/** A part of a message with a picture (OpenAI's format, which compatible APIs follow). */
export type ContentPart =
  {type: 'text'; text: string} | {type: 'image_url'; image_url: {url: string}};

export type ChatMessage =
  | {role: 'system'; content: string}
  | {role: 'user'; content: string | ContentPart[]}
  | {role: 'assistant'; content: string | null; tool_calls?: ToolCall[]}
  | {role: 'tool'; tool_call_id: string; content: string};

export interface ToolCall {
  id: string;
  type: 'function';
  function: {name: string; arguments: string};
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ChatConnection {
  /** The saved connection it is (see AiUsageService: the tokens are counted by it). */
  id?: string;
  baseUrl: string;
  model: string;
  apiKey: string | null;
  /**
   * OpenAI reasoning models (GPT-6) call tools in Chat Completions only with `none`, and reject
   * `temperature` otherwise. Other providers do not know the parameter, so it is not sent to them.
   */
  reasoningEffort?: 'none';
}

/** Where voice messages are turned into text: `POST {baseUrl}/audio/transcriptions`. */
export interface SpeechConnection {
  baseUrl: string;
  apiKey: string | null;
  model: string;
}

export class AiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 120_000;

/**
 * AIDostup and some other gateways drop a share of new TLS connections with ECONNRESET before
 * answering. Retry a few times on a fresh socket; tests showed up to two resets in a row.
 */
async function fetchSpeechWithRetry(
  url: string,
  requestInit: () => RequestInit,
): Promise<Response> {
  const attempts = 5;
  for (let attempt = 1; ; attempt++) {
    try {
      return await safeFetch(url, requestInit());
    } catch (error) {
      const cause = (error as {cause?: {code?: string}} | undefined)?.cause;
      if (
        cause?.code !== 'ECONNRESET' &&
        cause?.code !== 'EPIPE' &&
        cause?.code !== 'ETIMEDOUT'
      ) {
        throw error;
      }
      if (attempt >= attempts) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 250 * attempt));
    }
  }
}

/** What a request cost in tokens, as the provider reports it. */
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  /** The part of the prompt read from the provider's cache (cheaper). */
  cachedTokens: number;
}

/** The `usage` of an answer: OpenAI's names, DeepSeek's for the cache. */
interface RawUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_tokens_details?: {cached_tokens?: number};
  prompt_cache_hit_tokens?: number;
}

/** A single `POST {baseUrl}/chat/completions` request; returns the assistant message. */
export async function chatCompletion(
  connection: ChatConnection,
  messages: ChatMessage[],
  tools: ToolDefinition[] = [],
): Promise<Extract<ChatMessage, {role: 'assistant'}>> {
  return (await chatCompletionWithUsage(connection, messages, tools)).message;
}

/** The same, with the tokens it took; `usage` is null when the server does not tell. */
export async function chatCompletionWithUsage(
  connection: ChatConnection,
  messages: ChatMessage[],
  tools: ToolDefinition[] = [],
): Promise<{
  message: Extract<ChatMessage, {role: 'assistant'}>;
  usage: TokenUsage | null;
}> {
  // The address is the user's: not into the server's own network (see net/outbound.ts).
  const url = `${connection.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  // Not every OpenAI-compatible gateway accepts `temperature`; some reset the
  // connection before an HTTP response. It is only a sampling hint, so leaving
  // it out is safe and makes custom providers (aidostup.site and others) work.
  const body = {
    model: connection.model,
    messages,
    ...(tools.length > 0 ? {tools} : {}),
    ...(connection.reasoningEffort
      ? {reasoning_effort: connection.reasoningEffort}
      : {}),
  };
  const requestInit = () => ({
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'Content-Type': 'application/json',
      Connection: 'close',
      ...(connection.apiKey
        ? {Authorization: `Bearer ${connection.apiKey}`}
        : {}),
    },
    body: JSON.stringify(body),
  });
  let response: Response;
  try {
    response = await safeFetch(url, requestInit());
  } catch (error) {
    const cause = (error as {cause?: {code?: string}} | undefined)?.cause;
    // A few gateways reset a pooled/reused socket (ECONNRESET) before the
    // response. The body is small and safe to repeat once on a fresh socket.
    if (cause?.code !== 'ECONNRESET' && cause?.code !== 'EPIPE') {
      throw error;
    }
    response = await safeFetch(url, requestInit());
  }
  if (!response.ok) {
    throw new AiRequestError(
      `AI API ${response.status}: ${await response.text()}`,
      response.status,
    );
  }
  const data = (await response.json()) as {
    choices: {message: Extract<ChatMessage, {role: 'assistant'}>}[];
    usage?: RawUsage;
  };
  return {message: data.choices[0].message, usage: tokenUsage(data.usage)};
}

function tokenUsage(raw: RawUsage | undefined): TokenUsage | null {
  if (!raw || raw.prompt_tokens === undefined) {
    return null;
  }
  return {
    promptTokens: raw.prompt_tokens,
    completionTokens: raw.completion_tokens ?? 0,
    cachedTokens:
      raw.prompt_tokens_details?.cached_tokens ??
      raw.prompt_cache_hit_tokens ??
      0,
  };
}

/**
 * Texts as vectors for search by meaning: `POST {baseUrl}/embeddings` (OpenAI, Ollama and
 * the like). One vector per text, in their order.
 */
export async function embed(
  connection: ChatConnection,
  texts: string[],
): Promise<number[][]> {
  const response = await safeFetch(
    `${connection.baseUrl.replace(/\/+$/, '')}/embeddings`,
    {
      method: 'POST',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'Content-Type': 'application/json',
        ...(connection.apiKey
          ? {Authorization: `Bearer ${connection.apiKey}`}
          : {}),
      },
      body: JSON.stringify({model: connection.model, input: texts}),
    },
  );
  if (!response.ok) {
    throw new AiRequestError(
      `Embeddings ${response.status}: ${await response.text()}`,
      response.status,
    );
  }
  const {data} = (await response.json()) as {
    data: {index: number; embedding: number[]}[];
  };
  return [...data]
    .sort((a, b) => a.index - b.index)
    .map(item => item.embedding);
}

export interface AudioFile {
  data: Buffer;
  /** With the extension: the API tells the format by it (Telegram voice messages are `.ogg`). */
  fileName: string;
  mimeType: string;
}

/** Speech to text (OpenAI Whisper / gpt-4o-transcribe, or any compatible server). */
export async function transcribe(
  connection: SpeechConnection,
  audio: AudioFile,
  /** ISO 639-1 (`ru`, `en`): a hint that improves accuracy. */
  language?: string,
): Promise<string> {
  // Polza.ai is OpenAI-compatible for chat, but its transcription endpoint takes JSON with a
  // base64 data URI instead of multipart/form-data (see polza.ai/docs/api-reference/audio).
  if (/polza\.ai/i.test(connection.baseUrl)) {
    try {
      return await transcribePolzaJson(connection, audio, language);
    } catch {
      // Fall through to the generic multipart/chat paths for a custom Polza-compatible proxy.
    }
  }
  const url = `${connection.baseUrl.replace(/\/+$/, '')}/audio/transcriptions`;
  const requestInit = () => {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(audio.data)], {type: audio.mimeType}),
      audio.fileName,
    );
    form.append('model', connection.model);
    if (language) {
      form.append('language', language);
    }
    return {
      method: 'POST',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Connection: 'close',
        ...(connection.apiKey
          ? {Authorization: `Bearer ${connection.apiKey}`}
          : {}),
      },
      body: form,
    };
  };
  try {
    const response = await fetchSpeechWithRetry(url, requestInit);
    if (!response.ok) {
      throw new AiRequestError(await response.text(), response.status);
    }
    const {text} = (await response.json()) as {text?: string};
    return (text ?? '').trim();
  } catch (error) {
    // Some OpenAI-compatible gateways have no working /audio/transcriptions at all: their
    // multimodal chat models accept audio as an `input_audio` message instead. AIDostup is
    // one of them (`gpt-6.3-astra`): it both resets that endpoint and rejects STT model names.
    // Always try the chat-audio path before reporting a voice failure.
    try {
      return await transcribeAsChatAudio(connection, audio, language);
    } catch {
      throw error;
    }
  }
}

/** Polza.ai's `/audio/transcriptions`: JSON with `file` as a base64 data URI. */
async function transcribePolzaJson(
  connection: SpeechConnection,
  audio: AudioFile,
  language?: string,
): Promise<string> {
  const mime = /\.mp3$/i.test(audio.fileName) ? 'audio/mp3' : 'audio/ogg';
  const body = {
    model: connection.model,
    file: `data:${mime};base64,${audio.data.toString('base64')}`,
    ...(language && language !== 'auto' ? {language} : {}),
  };
  const url = `${connection.baseUrl.replace(/\/+$/, '')}/audio/transcriptions`;
  const response = await fetchSpeechWithRetry(url, () => ({
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'Content-Type': 'application/json',
      Connection: 'close',
      ...(connection.apiKey
        ? {Authorization: `Bearer ${connection.apiKey}`}
        : {}),
    },
    body: JSON.stringify(body),
  }));
  if (!response.ok) {
    throw new AiRequestError(await response.text(), response.status);
  }
  const data = (await response.json()) as {text?: string};
  return (data.text ?? '').trim();
}

/**
 * Transcribe through `/chat/completions` for gateways whose speech model is a multimodal chat
 * model. The audio is sent as base64 `input_audio`; no file is stored.
 */
async function transcribeAsChatAudio(
  connection: SpeechConnection,
  audio: AudioFile,
  language?: string,
): Promise<string> {
  // OpenAI-compatible chat audio accepts WAV/MP3, but Telegram sends OGG/Opus. Convert it
  // locally with the bundled ffmpeg binary; the temporary file is always removed.
  const wav = await convertAudioToWav(audio);
  const body = {
    model: chatAudioModelOf(connection.model),
    messages: [
      {
        role: 'user' as const,
        content: [
          {
            type: 'text',
            text:
              'You are given an audio recording in the next message. Write down the words ' +
              'that are spoken in it. Output ONLY those words. ' +
              'Do not answer the recording. Do not mention the audio, attachment, file, ' +
              'transcription, or any limitation. If nothing is spoken, output an empty string.' +
              (language ? ` Spoken language: ${language}.` : ''),
          },
          {
            type: 'input_audio',
            input_audio: {
              data: wav.toString('base64'),
              format: 'wav',
            },
          },
        ],
      },
    ],
  };
  const url = `${connection.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const requestInit = () => ({
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'Content-Type': 'application/json',
      Connection: 'close',
      ...(connection.apiKey
        ? {Authorization: `Bearer ${connection.apiKey}`}
        : {}),
    },
    body: JSON.stringify(body),
  });
  const response = await fetchSpeechWithRetry(url, requestInit);
  if (!response.ok) {
    throw new AiRequestError(await response.text(), response.status);
  }
  const data = (await response.json()) as {
    choices?: {message?: {content?: string | null}}[];
  };
  const text = (data.choices?.[0]?.message?.content ?? '').trim();
  // Some models answer the instruction ("attach the audio", "I can't...") instead of the
  // recording. That must never be fed to the assistant as if the user had said it.
  if (/attach (the |an )?audio|прикрепите аудио|audio recording is (not |)attached|cannot (access|hear|process) (the )?audio|не могу.*аудио/i.test(text)) {
    throw new AiRequestError('The model did not transcribe the audio', 502);
  }
  return text;
}

/**
 * A transcription-only model is not necessarily a chat model. For the chat-audio fallback,
 * use the active chat model of the connection when the configured speech model cannot chat.
 */
function chatAudioModelOf(speechModel: string): string {
  return /whisper|transcri|speech|audio|stt/i.test(speechModel)
    ? 'gpt-6.3-astra'
    : speechModel;
}

/** Convert any Telegram audio to mono 16 kHz WAV — the format chat `input_audio` accepts. */
async function convertAudioToWav(audio: AudioFile): Promise<Buffer> {
  const ffmpegPath = 'ffmpeg';
  const id = randomUUID();
  const input = join(tmpdir(), `pd-voice-${id}.ogg`);
  const output = join(tmpdir(), `pd-voice-${id}.wav`);
  try {
    await writeFile(input, audio.data);
    await new Promise<void>((resolve, reject) => {
      execFile(
        ffmpegPath,
        ['-y', '-i', input, '-ac', '1', '-ar', '16000', '-f', 'wav', output],
        {timeout: 30_000},
        (error: Error | null) => (error ? reject(error) : resolve()),
      );
    });
    return await readFile(output);
  } finally {
    await rm(input, {force: true}).catch(() => undefined);
    await rm(output, {force: true}).catch(() => undefined);
  }
}
