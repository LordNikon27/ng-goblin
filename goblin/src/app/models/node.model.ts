export type NodeType = 'website';

export interface NodeData {
  id: string;
  project_id: string;
  type: NodeType;
  label: string;
  value: string;
  normalized_value: string;
  metadata: Record<string, unknown>;
  position_x: number;
  position_y: number;
  created_at: string;
  updated_at: string;
}

export interface NodeCreateRequest {
  type: NodeType;
  label: string;
  value: string;
  position_x: number;
  position_y: number;
}

export class InvestigationNode {
  readonly id: string;
  readonly projectId: string;
  readonly type: NodeType;

  label: string;
  value: string;
  normalizedValue: string;
  metadata: Record<string, unknown>;
  positionX: number;
  positionY: number;

  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(data: NodeData) {
    this.id = data.id;
    this.projectId = data.project_id;
    this.type = data.type;
    this.label = data.label;
    this.value = data.value;
    this.normalizedValue = data.normalized_value;
    this.metadata = data.metadata;
    this.positionX = data.position_x;
    this.positionY = data.position_y;
    this.createdAt = new Date(data.created_at);
    this.updatedAt = new Date(data.updated_at);
  }
}