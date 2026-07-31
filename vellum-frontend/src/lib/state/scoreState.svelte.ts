import { PAGE } from '../config/constants';

// НА ЦЕ (підстав свій IP):
const API_URL = 'http://192.168.0.100:8000';

export type Stroke = { x: number; y: number; pressure: number; time: number }[];
export type BoundingBox = { x: number; y: number; w: number; h: number };
export interface RecognizedNote { pitch: string; duration: string; confidence: number; }
export interface StrokeGroup { id: string; strokes: Stroke[]; boundingBox: BoundingBox; result?: RecognizedNote; staveIndex?: number; }

class ScoreState {
  groups = $state<StrokeGroup[]>([]);
  activeStaveIndex = $state<number | null>(0);
  hoveredGroupId = $state<string | null>(null);
  isToolbarVisible = $state(true);

  title = $state("Untitled Score");
  subtitle = $state("Subtitle");
  composer = $state("Composer");
  arranger = $state("Arranger");

  defaultTopLedgers = $state(3);
  defaultBottomLedgers = $state(4);
  staveConfigs = $state([{ topLedgers: 3, bottomLedgers: 4 }]);
  selectedStaveIndex = $state<number>(0);

  exportJSON() {
    const data = {
      version: 1,
      metadata: {
        title: this.title,
        subtitle: this.subtitle,
        composer: this.composer,
        arranger: this.arranger,
      },
      staveConfigs: $state.snapshot(this.staveConfigs),
      groups: this.groups.map(g => ({
        id: g.id,
        strokes: g.strokes,
        boundingBox: g.boundingBox,
        staveIndex: g.staveIndex,
        result: g.result
      }))
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.title.replace(/\s+/g, '_') || 'score'}.vellum`;
    link.click();
    URL.revokeObjectURL(url);
  }

  importJSON(jsonData: string) {
    try {
      const data = JSON.parse(jsonData);
      if (data.version > 1) {
        console.warn('Importing a newer version of .vellum file. Some features might not work as expected.');
      }

      if (data.metadata) {
        this.title = data.metadata.title ?? "Untitled";
        this.subtitle = data.metadata.subtitle ?? "";
        this.composer = data.metadata.composer ?? "";
        this.arranger = data.metadata.arranger ?? "";
      }

      if (data.staveConfigs) {
        this.staveConfigs = data.staveConfigs;
      }

      if (data.groups) {
        this.groups = data.groups;
      }

      // Reset UI state
      this.activeStaveIndex = null;
      this.hoveredGroupId = null;
      this.selectedStaveIndex = 0;
    } catch (e) {
      console.error('Failed to parse .vellum file', e);
      alert('Помилка при читанні файлу. Перевірте формат.');
    }
  }

  pagesData = $derived.by(() => {
    const USABLE_HEIGHT = PAGE.HEIGHT - PAGE.MARGIN_BOTTOM;

    const pages: any[][] = [[]];
    const boundsList: { top: number; bottom: number; linesY: number[]; staveY: number }[] = [];
    let currentPageIdx = 0;
    let currentY = PAGE.MARGIN_TOP_FIRST; 

    this.staveConfigs.forEach((config, index) => {
      const topSpace = config.topLedgers * 10;
      const bottomSpace = config.bottomLedgers * 10;
      const staveHeight = 40; 
      const bufferPx = 15;

      const totalFootprint = topSpace + staveHeight + bottomSpace + bufferPx;

      if (currentY + totalFootprint > USABLE_HEIGHT && pages[currentPageIdx].length > 0) {
        pages.push([]);
        currentPageIdx++;
        currentY = PAGE.MARGIN_TOP_STANDARD; 
      }

      const staveTopLineY = currentY + topSpace;
      const staveBottomLineY = staveTopLineY + staveHeight;

      const bounds = {
        top: currentY,
        bottom: staveBottomLineY + bottomSpace,
        linesY: [0, 1, 2, 3, 4].map(line => staveTopLineY + line * 10),
        staveY: staveTopLineY - 40 
      };

      boundsList[index] = bounds;
      pages[currentPageIdx].push({ ...config, globalIndex: index, bounds });

      currentY = bounds.bottom + bufferPx;
    });

    return { pages, boundsList };
  });

  get pages() { return this.pagesData.pages; }
  get staffBoundsList() { return this.pagesData.boundsList; }

  addStave() {
    this.staveConfigs.push({ topLedgers: this.defaultTopLedgers, bottomLedgers: this.defaultBottomLedgers });
  }

  selectStave(index: number) {
    this.selectedStaveIndex = index;
    this.activeStaveIndex = index;
  }

  addGroup(group: StrokeGroup) {
    this.groups.push(group);
    this.recognizeGroup(group);
  }

  removeGroup(id: string) {
    this.groups = this.groups.filter(g => g.id !== id);
  }

  getStaveIndexForY(y: number, allowedIndices: number[]): number | null {
    if (this.staffBoundsList.length === 0) return null;
    let closest: number | null = null;
    let minDiff = Infinity;
    allowedIndices.forEach((index) => {
      const b = this.staffBoundsList[index];
      if (!b) return;
      // Хітбокс: рядок "ловить" мишку на 30 пікселів вище і нижче своїх пунктирів
      if (y >= b.top - 30 && y <= b.bottom + 30) {
        const centerY = (b.top + b.bottom) / 2;
        const diff = Math.abs(y - centerY);
        if (diff < minDiff) { minDiff = diff; closest = index; }
      }
    });
    return closest; // Поверне null, якщо ти клікнув у пусте місце!
  }
  
  // Рахує мінімально необхідну кількість лінійок для збереження існуючого чорнила
  getMinRequiredLedgers(staveIndex: number) {
    let minTop = 0;
    let minBottom = 0;
    
    const lineSpacing = 10; 
    
    // БАГФІКС: Локальні координати чорнила відштовхуються від `staveY`, 
    // який дорівнює `staveTopLineY - 40` (через внутрішні відступи VexFlow). 
    // Тому насправді перша лінія стану — це Y = 40, а п'ята лінія — Y = 80.
    const topStaffLineY = 40;
    const bottomStaffLineY = 80;

    const staveGroups = this.groups.filter(g => g.staveIndex === staveIndex);

    for (const group of staveGroups) {
      const topY = group.boundingBox.y;
      const bottomY = group.boundingBox.y + group.boundingBox.h;

      // Якщо чорнило вилазить вгору (вище першої лінії, тобто y < 40)
      if (topY < topStaffLineY) {
        const reqTop = Math.ceil((topStaffLineY - topY) / lineSpacing);
        if (reqTop > minTop) minTop = reqTop;
      }

      // Якщо чорнило вилазить вниз (нижче п'ятої лінії, тобто y > 80)
      if (bottomY > bottomStaffLineY) {
        const reqBottom = Math.ceil((bottomY - bottomStaffLineY) / lineSpacing);
        if (reqBottom > minBottom) minBottom = reqBottom;
      }
    }

    return { minTop, minBottom };
  }
  

  private async recognizeGroup(group: StrokeGroup) {
    try {
      const staveIndex = group.staveIndex ?? 0;
      const staveData = this.staffBoundsList[staveIndex];
      const staffLinesY = staveData?.linesY ?? [40, 50, 60, 70, 80];
      const staveY = staveData?.staveY ?? 0;

      // --- ПОВЕРТАЄМО ГЛОБАЛЬНІ КООРДИНАТИ ТІЛЬКИ ДЛЯ БЕКЕНДУ ---
      const absoluteStrokes = group.strokes.map(s => s.map(p => ({ ...p, y: p.y + staveY })));
      const absoluteBox = { ...group.boundingBox, y: group.boundingBox.y + staveY };

      const response = await fetch(`${API_URL}/recognize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          strokes: absoluteStrokes, 
          boundingBox: absoluteBox, 
          staffLinesY: staffLinesY 
        }),
      });
      if (!response.ok) throw new Error(`Backend error`);
      const data: RecognizedNote = await response.json();
      const foundGroup = this.groups.find(g => g.id === group.id);
      if (foundGroup) foundGroup.result = data;
    } catch (error) {
      console.error('Failed to recognize stroke group:', error);
    }
  }

  reset() { this.groups = []; }
}

export const scoreState = new ScoreState();