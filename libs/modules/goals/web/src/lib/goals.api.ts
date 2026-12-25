import {httpResource} from '@angular/common/http';
import {inject, Injectable} from '@angular/core';
import {GOALS_READS, goalsApi} from '@pd/client-core';
import {Goal, GoalInput} from '@pd/contracts';
import {DASHBOARD_CLIENT, fromCore} from '@pd/web-core';

/** Angular wrapper for the goals client. */
@Injectable({providedIn: 'root'})
export class GoalsApi {
  private readonly goals = goalsApi(inject(DASHBOARD_CLIENT).api);

  list() {
    return httpResource<Goal[]>(() => GOALS_READS.list());
  }

  create(input: GoalInput) {
    return fromCore(() => this.goals.create(input));
  }

  update(id: string, input: GoalInput) {
    return fromCore(() => this.goals.update(id, input));
  }

  remove(id: string) {
    return fromCore(() => this.goals.remove(id));
  }

  reorder(ids: string[]) {
    return fromCore(() => this.goals.reorder(ids));
  }

  photo(photoId: string) {
    return fromCore(() => this.goals.photo(photoId));
  }

  addPhoto(id: string, file: File) {
    return fromCore(() => this.goals.addPhoto(id, file, file.name));
  }

  removePhoto(id: string, photoId: string) {
    return fromCore(() => this.goals.removePhoto(id, photoId));
  }
}
