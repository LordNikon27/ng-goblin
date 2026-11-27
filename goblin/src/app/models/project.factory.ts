import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import {
  Project,
  ProjectCreateRequest,
  ProjectData,
  ProjectDetail,
  ProjectDetailData
} from './project.model';

@Injectable({
  providedIn: 'root'
})
export class ProjectFactory {
  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    'http://127.0.0.1:8000/api/projects';

  create(request: ProjectCreateRequest): Observable<Project> {
    return this.http
      .post<ProjectData>(this.apiUrl, request)
      .pipe(
        map(data => new Project(data))
      );
  }

  list(): Observable<Project[]> {
  return this.http
    .get<ProjectData[]>(this.apiUrl)
    .pipe(
      map(projects =>
        projects.map(project => new Project(project))
      )
    );
}

getById(projectId: string): Observable<ProjectDetail> {
  return this.http
    .get<ProjectDetailData>(
      `${this.apiUrl}/${projectId}`
    )
    .pipe(
      map(project => new ProjectDetail(project))
    );
}
}