import { Injectable, signal } from '@angular/core';

export interface SavedDiagram {
  id: string;
  name: string;
  updatedAt: number;
  nodes: any[];
  edges: any[];
}

@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly STORAGE_KEY = 'bpm_saved_diagrams';
  private readonly CURRENT_DIAGRAM_KEY = 'bpm_current_diagram_id';
  
  readonly savedDiagrams = signal<SavedDiagram[]>(this.loadAllFromStorage());
  readonly currentDiagramId = signal<string | null>(this.loadCurrentIdFromStorage());

  private loadAllFromStorage(): SavedDiagram[] {
    if (typeof localStorage === 'undefined') return [];
    const data = localStorage.getItem(this.STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  }

  private loadCurrentIdFromStorage(): string | null {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(this.CURRENT_DIAGRAM_KEY);
  }

  saveDiagram(id: string, name: string, nodes: any[], edges: any[]): void {
    const diagrams = this.loadAllFromStorage();
    const existingIndex = diagrams.findIndex(d => d.id === id);
    
    const newDiagram: SavedDiagram = {
      id,
      name,
      updatedAt: Date.now(),
      nodes,
      edges
    };

    if (existingIndex >= 0) {
      diagrams[existingIndex] = newDiagram;
    } else {
      diagrams.push(newDiagram);
    }

    this.persistDiagrams(diagrams);
    this.setCurrentDiagramId(id);
  }

  loadDiagram(id: string): SavedDiagram | undefined {
    const diagrams = this.loadAllFromStorage();
    const diagram = diagrams.find(d => d.id === id);
    if (diagram) {
      this.setCurrentDiagramId(id);
    }
    return diagram;
  }

  deleteDiagram(id: string): void {
    let diagrams = this.loadAllFromStorage();
    diagrams = diagrams.filter(d => d.id !== id);
    this.persistDiagrams(diagrams);
    
    if (this.currentDiagramId() === id) {
      this.setCurrentDiagramId(null);
    }
  }

  setCurrentDiagramId(id: string | null): void {
    if (typeof localStorage !== 'undefined') {
      if (id) {
        localStorage.setItem(this.CURRENT_DIAGRAM_KEY, id);
      } else {
        localStorage.removeItem(this.CURRENT_DIAGRAM_KEY);
      }
    }
    this.currentDiagramId.set(id);
  }

  private persistDiagrams(diagrams: SavedDiagram[]): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(diagrams));
    }
    this.savedDiagrams.set(diagrams);
  }

  exportJson(diagram: SavedDiagram): void {
    if (typeof document === 'undefined') return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(diagram, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href",     dataStr);
    downloadAnchorNode.setAttribute("download", `${diagram.name.replace(/\s+/g, '_')}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  }

  importJson(file: File): Promise<SavedDiagram> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const json = JSON.parse(event.target?.result as string);
          if (json.id && json.name && json.nodes && json.edges) {
            this.saveDiagram(json.id, json.name, json.nodes, json.edges);
            resolve(json);
          } else {
            reject(new Error("Invalid diagram format"));
          }
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = (error) => reject(error);
      reader.readAsText(file);
    });
  }
}
