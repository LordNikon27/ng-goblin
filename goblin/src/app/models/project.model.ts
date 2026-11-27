import {
  InvestigationNode,
  NodeData
} from './node.model';

export interface ProjectData {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectDetailData extends ProjectData {
  nodes: NodeData[];
}

export interface ProjectCreateRequest {
  name: string;
  description: string | null;
}

export class Project {
  readonly id: string;
  name: string;
  description: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(data: ProjectData) {
    this.id = data.id;
    this.name = data.name;
    this.description = data.description;
    this.createdAt = new Date(data.created_at);
    this.updatedAt = new Date(data.updated_at);
  }
}

export class ProjectDetail extends Project {
  readonly nodes: InvestigationNode[];

  constructor(data: ProjectDetailData) {
    super(data);

    this.nodes = data.nodes.map(
      nodeData => new InvestigationNode(nodeData)
    );
  }
}