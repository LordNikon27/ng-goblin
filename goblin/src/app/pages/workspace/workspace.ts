import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzSplitterModule } from 'ng-zorro-antd/splitter';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { DecimalPipe } from '@angular/common';
import { Health } from '../../services/health';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { finalize } from 'rxjs';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { ProjectFactory } from '../../models/project.factory';
import {
  Project,
  ProjectCreateRequest,
  ProjectDetail
} from '../../models/project.model';
import { NodeFactory } from '../../models/node.factory';
import {
  InvestigationNode,
  NodeCreateRequest,
  NodeType
} from '../../models/node.model';
import { NzListModule } from 'ng-zorro-antd/list';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { DatePipe } from '@angular/common';
import cytoscape, {
  Core,
  ElementDefinition
} from 'cytoscape';

@Component({
  selector: 'app-workspace',
  imports: [
    NzButtonModule, NzIconModule, NzLayoutModule, NzSplitterModule, NzTooltipModule, DecimalPipe,
    ReactiveFormsModule, NzFormModule, NzInputModule, NzModalModule, NzListModule, NzSpinModule,
    DatePipe
  ],
  templateUrl: './workspace.html',
  styleUrl: './workspace.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Workspace implements OnInit, AfterViewInit, OnDestroy {
  private readonly formBuilder = inject(FormBuilder);
  private readonly projectFactory = inject(ProjectFactory);
  private readonly messageService = inject(NzMessageService);
  private readonly healthService = inject(Health);
  private readonly destroyRef = inject(DestroyRef);
  private readonly nodeFactory = inject(NodeFactory);

  @ViewChild('cytoscapeContainer')
  private cytoscapeContainer?: ElementRef<HTMLDivElement>;

  private cytoscapeInstance: Core | null = null;
  private graphResizeObserver: ResizeObserver | null = null;
  private graphViewInitialized = false;

  protected readonly projectModalVisible = signal(false);
  protected readonly projectSaving = signal(false);
  protected readonly activeProject = signal<Project | null>(null);

  protected readonly projectListVisible = signal(false);
protected readonly projectListLoading = signal(false);
protected readonly projectOpening = signal<string | null>(null);
protected readonly availableProjects = signal<Project[]>([]);

  protected readonly projectForm = this.formBuilder.nonNullable.group({
  name: [
    '',
    [
      Validators.required,
      Validators.maxLength(150)
    ]
  ],
  description: [
    '',
    [
      Validators.maxLength(2000)
    ]
  ]
});
protected readonly backendStatus = signal<
  'connecting' | 'ready' | 'unavailable'
>('unavailable');

protected readonly nodeModalVisible = signal(false);
protected readonly nodeSaving = signal(false);

protected readonly nodes = signal<InvestigationNode[]>([]);

protected readonly backendVersion = signal<string | null>(null);

protected readonly nodeForm = this.formBuilder.nonNullable.group({
  type: ['website' as NodeType],
  label: [
    '',
    [
      Validators.required,
      Validators.maxLength(150)
    ]
  ],
  value: [
    '',
    [
      Validators.required,
      Validators.maxLength(2048)
    ]
  ]
});
ngOnInit(): void {
  this.checkBackendHealth();
}

ngAfterViewInit(): void {
  this.initializeGraph();
}

ngOnDestroy(): void {
  this.graphResizeObserver?.disconnect();
  this.cytoscapeInstance?.destroy();

  this.graphResizeObserver = null;
  this.cytoscapeInstance = null;
}

private initializeGraph(): void {
  const container =
    this.cytoscapeContainer?.nativeElement;

  if (!container || this.cytoscapeInstance) {
    return;
  }

  this.cytoscapeInstance = cytoscape({
    container,
    elements: [],
    minZoom: 0.2,
    maxZoom: 3,
    wheelSensitivity: 0.2,

    style: [
      {
        selector: 'node',
        style: {
          width: 72,
          height: 72,
          shape: 'round-rectangle',
          'background-color': '#1677ff',
          'border-width': 3,
          'border-color': '#ffffff',
          'label': 'data(label)',
          'color': '#172033',
          'font-size': 12,
          'font-weight': 600,
          'text-valign': 'bottom',
          'text-halign': 'center',
          'text-margin-y': 10,
          'text-wrap': 'wrap',
          'text-max-width': '130px',
          'overlay-opacity': 0
        }
      },
      {
        selector: 'node[type = "website"]',
        style: {
          'background-color': '#1677ff',
          'shape': 'round-rectangle'
        }
      },
      {
        selector: 'node:selected',
        style: {
          'border-width': 4,
          'border-color': '#52c41a',
          'background-color': '#0958d9'
        }
      },
      {
        selector: 'node:active',
        style: {
          'overlay-color': '#1677ff',
          'overlay-opacity': 0.12,
          'overlay-padding': 8
        }
      }
    ],

    layout: {
      name: 'preset'
    }
  });

  this.registerGraphEvents();
  this.observeGraphSize();
  this.renderGraphNodes();
}

private registerGraphEvents(): void {
  const graph = this.cytoscapeInstance;

  if (!graph) {
    return;
  }

  graph.on('tap', 'node', event => {
    const nodeId = event.target.id();

    const selectedNode = this.nodes().find(
      node => node.id === nodeId
    );

    if (!selectedNode) {
      return;
    }

    console.log('Nodo selezionato:', selectedNode);
  });

  graph.on('tap', event => {
    if (event.target === graph) {
      graph.elements().unselect();
    }
  });
}

protected checkBackendHealth(): void {

  if (this.backendStatus() === 'connecting') {
    return;
  }

  this.backendStatus.set('connecting');

  this.healthService
    .getHealth()
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe({
      next: response => {
        this.backendVersion.set(response.version);

        this.backendStatus.set(
          response.status === 'ready'
            ? 'ready'
            : 'unavailable'
        );
      },
      error: () => {
        this.backendVersion.set(null);
        this.backendStatus.set('unavailable');
      }
    });
}

 protected inspectorVisible = true;

  protected terminalExpanded = false;

  /**
   * Dimensione effettivamente applicata al pannello terminale.
   * Un valore numerico viene interpretato da NG-ZORRO come pixel.
   */
  protected terminalSize = 38;

  /**
   * Ultima altezza scelta mentre il terminale era aperto.
   * Viene riutilizzata alla successiva apertura.
   */
  protected lastExpandedTerminalSize = 260;

  protected readonly terminalCollapsedSize = 38;
  protected readonly terminalMinimumExpandedSize = 160;

  protected toggleInspector(): void {
    this.inspectorVisible = !this.inspectorVisible;
  }

  protected toggleTerminal(): void {
    if (this.terminalExpanded) {
      this.collapseTerminal();
      return;
    }

    this.expandTerminal();
  }

  protected expandTerminal(): void {
    this.terminalExpanded = true;

    this.terminalSize = Math.max(
      this.lastExpandedTerminalSize,
      this.terminalMinimumExpandedSize
    );
  }

  protected collapseTerminal(): void {
    if (
      this.terminalSize >=
      this.terminalMinimumExpandedSize
    ) {
      this.lastExpandedTerminalSize =
        this.terminalSize;
    }

    this.terminalExpanded = false;
    this.terminalSize = this.terminalCollapsedSize;
  }

  /**
   * Viene chiamato mentre l'utente trascina lo splitter.
   *
   * Il secondo elemento dell'array corrisponde al pannello inferiore,
   * cioè al terminale.
   */
  protected onTerminalResize(
    panelSizes: number[]
  ): void {
    const resizedTerminalSize = panelSizes[1];

    if (resizedTerminalSize === undefined) {
      return;
    }

    this.terminalSize = resizedTerminalSize;

    if (
      resizedTerminalSize >
      this.terminalCollapsedSize
    ) {
      this.terminalExpanded = true;
    }
  }

  /**
   * Al termine del trascinamento normalizziamo la dimensione.
   */
  protected onTerminalResizeEnd(
    panelSizes: number[]
  ): void {
    const resizedTerminalSize = panelSizes[1];

    if (resizedTerminalSize === undefined) {
      return;
    }

    /*
     * Se l'utente trascina il terminale quasi completamente verso
     * il basso, lo chiudiamo in modo netto a 38 px.
     */
    if (
      resizedTerminalSize <
      this.terminalMinimumExpandedSize
    ) {
      this.collapseTerminal();
      return;
    }

    this.terminalExpanded = true;
    this.terminalSize = resizedTerminalSize;
    this.lastExpandedTerminalSize =
      resizedTerminalSize;
  }

  protected openProjectModal(): void {
  this.projectForm.reset({
    name: '',
    description: ''
  });

  this.projectModalVisible.set(true);
}

protected closeProjectModal(): void {
  if (this.projectSaving()) {
    return;
  }

  this.projectModalVisible.set(false);
}

protected saveProject(): void {
  if (this.projectForm.invalid) {
    this.projectForm.markAllAsTouched();
    return;
  }

  const formValue = this.projectForm.getRawValue();
  const projectName = formValue.name.trim();
  const projectDescription = formValue.description.trim();

  if (!projectName) {
    this.projectForm.controls.name.setErrors({
      required: true
    });

    return;
  }

  const request: ProjectCreateRequest = {
    name: projectName,
    description: projectDescription || null
  };

  this.projectSaving.set(true);

  this.projectFactory
    .create(request)
    .pipe(
      finalize(() => {
        this.projectSaving.set(false);
      })
    )
    .subscribe({
      next: project => {
        this.activeProject.set(project);
        this.nodes.set([]);
        this.renderGraphNodes();
        this.availableProjects.update(projects => [
          project,
          ...projects.filter(
            existingProject => existingProject.id !== project.id
          )
        ]);
        this.projectModalVisible.set(false);

        this.messageService.success(
          `Progetto "${project.name}" creato`
        );
      },
      error: error => {
        console.error(
          'Errore durante la creazione del progetto',
          error
        );

        this.messageService.error(
          'Impossibile creare il progetto'
        );
      }
    });
}

protected openNodeModal(): void {
  if (!this.activeProject()) {
    this.messageService.warning(
      'Crea o apri un progetto prima di aggiungere un nodo'
    );

    return;
  }

  this.nodeForm.reset({
    type: 'website',
    label: '',
    value: ''
  });

  this.nodeModalVisible.set(true);
}

protected closeNodeModal(): void {
  if (this.nodeSaving()) {
    return;
  }

  this.nodeModalVisible.set(false);
}

protected saveNode(): void {
  const activeProject = this.activeProject();

  if (!activeProject) {
    this.messageService.error(
      'Nessun progetto attivo'
    );

    return;
  }

  if (this.nodeForm.invalid) {
    this.nodeForm.markAllAsTouched();
    return;
  }

  const formValue = this.nodeForm.getRawValue();

  const label = formValue.label.trim();
  const value = formValue.value.trim();

  if (!label) {
    this.nodeForm.controls.label.setErrors({
      required: true
    });

    return;
  }

  if (!value) {
    this.nodeForm.controls.value.setErrors({
      required: true
    });

    return;
  }

  const request: NodeCreateRequest = {
    type: formValue.type,
    label,
    value,
    position_x: 0,
    position_y: 0
  };

  this.nodeSaving.set(true);

  this.nodeFactory
    .create(activeProject.id, request)
    .pipe(
      finalize(() => {
        this.nodeSaving.set(false);
      })
    )
    .subscribe({
      next: node => {
        this.nodes.update(currentNodes => [
          ...currentNodes,
          node
        ]);
        this.renderGraphNodes();

        this.nodeModalVisible.set(false);

        this.messageService.success(
          `Nodo "${node.label}" creato`
        );
      },
      error: error => {
        console.error(
          'Errore durante la creazione del nodo',
          error
        );

        if (error.status === 409) {
          this.messageService.warning(
            'Questo sito è già presente nel progetto'
          );

          return;
        }

        if (error.status === 422) {
          this.messageService.error(
            'Inserisci un indirizzo HTTP o HTTPS valido'
          );

          return;
        }

        if (error.status === 404) {
          this.messageService.error(
            'Il progetto attivo non esiste più'
          );

          return;
        }

        this.messageService.error(
          'Impossibile creare il nodo'
        );
      }
    });
}

protected openProjectList(): void {
  this.projectListVisible.set(true);
  this.loadProjects();
}

protected closeProjectList(): void {
  if (this.projectOpening()) {
    return;
  }

  this.projectListVisible.set(false);
}

private loadProjects(): void {
  this.projectListLoading.set(true);

  this.projectFactory
    .list()
    .pipe(
      finalize(() => {
        this.projectListLoading.set(false);
      })
    )
    .subscribe({
      next: projects => {
        this.availableProjects.set(projects);
      },
      error: error => {
        console.error(
          'Errore durante il caricamento dei progetti',
          error
        );

        this.messageService.error(
          'Impossibile caricare i progetti'
        );
      }
    });
}
protected openProject(project: Project): void {
  if (this.projectOpening()) {
    return;
  }

  this.projectOpening.set(project.id);

  this.projectFactory
    .getById(project.id)
    .pipe(
      finalize(() => {
        this.projectOpening.set(null);
      })
    )
    .subscribe({
      next: projectDetail => {
        this.activateProject(projectDetail);
        this.projectListVisible.set(false);

        this.messageService.success(
          `Progetto "${projectDetail.name}" aperto`
        );
      },
      error: error => {
        console.error(
          'Errore durante l’apertura del progetto',
          error
        );

        if (error.status === 404) {
          this.messageService.error(
            'Il progetto non esiste più'
          );

          this.loadProjects();
          return;
        }

        this.messageService.error(
          'Impossibile aprire il progetto'
        );
      }
    });
}

private activateProject(
  project: ProjectDetail
): void {
  this.activeProject.set(project);
  this.nodes.set([...project.nodes]);
  this.renderGraphNodes();
}

private observeGraphSize(): void {
  const container =
    this.cytoscapeContainer?.nativeElement;

  const graph = this.cytoscapeInstance;

  if (!container || !graph) {
    return;
  }

  this.graphResizeObserver = new ResizeObserver(() => {
    graph.resize();
  });

  this.graphResizeObserver.observe(container);
}

private buildGraphElements(): ElementDefinition[] {
  return this.nodes().map((node, index) => {
    const hasSavedPosition =
      node.positionX !== 0 ||
      node.positionY !== 0;

    const column = index % 4;
    const row = Math.floor(index / 4);

    const position = hasSavedPosition
      ? {
          x: node.positionX,
          y: node.positionY
        }
      : {
          x: 160 + column * 180,
          y: 140 + row * 160
        };

    return {
      group: 'nodes',
      data: {
        id: node.id,
        projectId: node.projectId,
        type: node.type,
        label: node.label,
        value: node.value
      },
      position
    };
  });
}

private renderGraphNodes(): void {
  const graph = this.cytoscapeInstance;

  if (!graph) {
    return;
  }

  const elements = this.buildGraphElements();

  graph.batch(() => {
    graph.elements().remove();
    graph.add(elements);
  });

  if (elements.length === 0) {
    graph.reset();
    return;
  }

  graph.fit(
    graph.elements(),
    70
  );
}

protected zoomIn(): void {
  const graph = this.cytoscapeInstance;

  if (!graph) {
    return;
  }

  graph.zoom({
    level: Math.min(
      graph.zoom() * 1.2,
      graph.maxZoom()
    ),
    renderedPosition: {
      x: graph.width() / 2,
      y: graph.height() / 2
    }
  });
}

protected zoomOut(): void {
  const graph = this.cytoscapeInstance;

  if (!graph) {
    return;
  }

  graph.zoom({
    level: Math.max(
      graph.zoom() / 1.2,
      graph.minZoom()
    ),
    renderedPosition: {
      x: graph.width() / 2,
      y: graph.height() / 2
    }
  });
}

protected fitGraph(): void {
  const graph = this.cytoscapeInstance;

  if (!graph || graph.elements().empty()) {
    return;
  }

  graph.fit(
    graph.elements(),
    70
  );
}
}


