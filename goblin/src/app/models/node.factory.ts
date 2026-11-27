import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import {
  InvestigationNode,
  NodeCreateRequest,
  NodeData
} from './node.model';

@Injectable({
  providedIn: 'root'
})
export class NodeFactory {
  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    'http://127.0.0.1:8000/api/projects';

  create(
    projectId: string,
    request: NodeCreateRequest
  ): Observable<InvestigationNode> {
    return this.http
      .post<NodeData>(
        `${this.apiUrl}/${projectId}/nodes`,
        request
      )
      .pipe(
        map(data => new InvestigationNode(data))
      );
  }
}