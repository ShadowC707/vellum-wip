<script lang="ts">
  import { scoreState, type Stroke, type StrokeGroup } from "../state/scoreState.svelte";
  import { simplifyDouglasPeucker } from "../utils/math";
  import { PAGE, UX, STAVE } from "../config/constants";
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';

  type Point = { x: number; y: number; pressure: number; time: number };
  
  // Додали окремий тип, щоб TypeScript більше не губився
  type PageStaveConfig = { topLedgers: number; bottomLedgers: number; globalIndex: number; bounds: any };

  let { pageStaves, pageIndex } = $props<{ 
    pageStaves: PageStaveConfig[],
    pageIndex: number 
  }>();

  let canvas: HTMLCanvasElement | undefined = $state();
  let ctx: CanvasRenderingContext2D | null = null;
  let isDrawing = false;
  let currentStroke = $state<Point[]>([]);
  let activeSymbolStrokes = $state<Point[][]>([]);
  let groupingTimeout: ReturnType<typeof setTimeout>;

  // ДОДАЄМО: Таймер для авто-схову чорнила
  let idleTimeout: ReturnType<typeof setTimeout>;

  let lastHoveredGroup: StrokeGroup | null = $state(null);
  const hoverAlpha = tweened(0, { duration: 150, easing: cubicOut });
  const inkAlpha = tweened(1);

  // Тепер явно вказуємо, що s - це PageStaveConfig
  const allowedIndices = $derived(pageStaves.map((s: PageStaveConfig) => s.globalIndex));

  $effect(() => {
    const isActiveOnThisPage = scoreState.activeStaveIndex !== null && allowedIndices.includes(scoreState.activeStaveIndex);
    inkAlpha.set(isActiveOnThisPage ? 1 : 0, { duration: isActiveOnThisPage ? 150 : 500 });
  });

  $effect(() => {
    if (canvas) {
      ctx = canvas.getContext("2d");
      const resize = () => {
        if (!canvas) return;
        canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight;
        redraw();
      };
      window.addEventListener("resize", resize); resize();
      return () => window.removeEventListener("resize", resize);
    }
  });

  $effect(() => {
    scoreState.groups; activeSymbolStrokes; currentStroke;
    $hoverAlpha; $inkAlpha; scoreState.activeStaveIndex;
    redraw();
  });

  function handleKeyDown(e: KeyboardEvent) {
    if ((e.key === 'Delete' || e.key === 'Backspace') && scoreState.hoveredGroupId) {
      scoreState.removeGroup(scoreState.hoveredGroupId);
      scoreState.hoveredGroupId = null; hoverAlpha.set(0); redraw();
    }
  }

  function redraw() {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const scaleX = canvas.width / PAGE.WIDTH;
    const scaleY = canvas.height / PAGE.HEIGHT;
    ctx.save();
    ctx.scale(scaleX, scaleY);
    
    ctx.lineCap = "round"; ctx.lineWidth = 2;

    if ($inkAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = $inkAlpha; ctx.strokeStyle = "black";
      for (const group of scoreState.groups) {
        if (allowedIndices.includes(group.staveIndex ?? -1) && group.staveIndex === scoreState.activeStaveIndex) {
            const config = pageStaves.find((s: PageStaveConfig) => s.globalIndex === group.staveIndex);
            const staveY = config ? config.bounds.staveY : 0;
            
            ctx.save();
            ctx.translate(0, staveY);
            drawStrokeArray(group.strokes);
            ctx.restore();
        }
      }
      ctx.restore();
    }

    if (scoreState.activeStaveIndex === null && lastHoveredGroup && $hoverAlpha > 0.01) {
      if (allowedIndices.includes(lastHoveredGroup.staveIndex ?? -1)) {
        // Додали опціональний чейнінг (?) для безпеки
        const config = pageStaves.find((s: PageStaveConfig) => s.globalIndex === lastHoveredGroup?.staveIndex);
        const staveY = config ? config.bounds.staveY : 0;
        
        ctx.save();
        ctx.strokeStyle = `rgba(0, 100, 255, ${$hoverAlpha})`;
        ctx.translate(0, staveY);
        drawStrokeArray(lastHoveredGroup.strokes);
        ctx.restore();
      }
    }

    ctx.strokeStyle = "blue";
    drawStrokeArray(activeSymbolStrokes);
    if (currentStroke.length > 0) drawSingleStroke(currentStroke);
    
    ctx.restore();
  }

  function drawStrokeArray(strokes: Point[][]) { for (const stroke of strokes) drawSingleStroke(stroke); }
  function drawSingleStroke(stroke: Point[]) {
    if (!ctx || stroke.length < 2) return;
    ctx.beginPath(); ctx.moveTo(stroke[0].x, stroke[0].y);
    for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i].x, stroke[i].y);
    ctx.stroke();
  }

  function getScaledXY(e: PointerEvent) {
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = PAGE.WIDTH / rect.width;
    const scaleY = PAGE.HEIGHT / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  function handlePointerDown(e: PointerEvent) {
    if (!canvas) return;

    const { x, y } = getScaledXY(e);
    const topMargin = pageIndex === 0 ? PAGE.MARGIN_TOP_FIRST : PAGE.MARGIN_TOP_STANDARD;
    if (y < topMargin) return;

    const clickedStave = scoreState.getStaveIndexForY(y, allowedIndices);

    // Перевіряємо, чи змінився фокус (користувач перейшов на інший стан)
    const isFocusChanged = clickedStave !== scoreState.activeStaveIndex;

    // --- БАГФІКС: Жорсткий розрив груп ---
    // Якщо фокус змінився, а старе чорнило ще чекає таймера — ПРИМУСОВО зберігаємо його!
    if (isFocusChanged && (activeSymbolStrokes.length > 0 || currentStroke.length > 0)) {
      clearTimeout(groupingTimeout);
      finalizeGroup();
    }

    // --- 1. SMART TOUCH (Керування пальцем) ---
    if (e.pointerType === 'touch') {
      if (clickedStave !== null) {
        scoreState.selectStave(clickedStave); // Тап по стану - вхід у режим письма
      } else {
        scoreState.activeStaveIndex = null;   // Тап повз - вихід (Preview)
      }
      return; // Палець ніколи не малює
    }

    // Блокуємо всі невідомі пристрої, дозволяємо малювати тільки стилусу або миші
    if (e.pointerType !== 'pen' && e.pointerType !== 'mouse') return;

    // --- 2. ЕРГОНОМІКА СТИЛУСА (Перший дотик = Фокус) ---
    if (isFocusChanged) {
      if (clickedStave !== null) {
        scoreState.selectStave(clickedStave);
        // МАГІЯ: Ми повертаємось, не починаючи малювання! 
        // Стан просто активувався. Наступний дотик вже буде писати.
        return; 
      } else {
        scoreState.activeStaveIndex = null;
      }
    }

    // --- 3. МАЛЮВАННЯ (тільки якщо стан вже був сфокусований) ---
    if (scoreState.activeStaveIndex === null) return;

    clearTimeout(idleTimeout); 
    
    canvas.setPointerCapture(e.pointerId);
    isDrawing = true; 
    clearTimeout(groupingTimeout);
    currentStroke = [{ x, y, pressure: e.pressure, time: Date.now() }];
    redraw();
  }

  function handlePointerMove(e: PointerEvent) {
   if (!canvas) return;
    if (e.pointerType === 'touch') return; 

    const { x, y } = getScaledXY(e);

    if (isDrawing) {
      // --- ФІЛОСОФСЬКИЙ БАГФІКС: Жорсткі межі стану ---
      const config = pageStaves.find(s => s.globalIndex === scoreState.activeStaveIndex);
      if (config) {
        // Допускаємо лише +2px на товщину лінії пера. Все інше - відрізаємо!
        const minY = config.bounds.top - STAVE.DRAWING_BUFFER_LIMIT;
        const maxY = config.bounds.bottom + STAVE.DRAWING_BUFFER_LIMIT;
        
        if (y < minY || y > maxY) {
          isDrawing = false;
          if (currentStroke.length > 2) activeSymbolStrokes.push([...currentStroke]);
          currentStroke = [];
          groupingTimeout = setTimeout(finalizeGroup, UX.GROUPING_DELAY);
          return;
        }
      }

      currentStroke.push({ x, y, pressure: e.pressure, time: Date.now() });
      redraw(); return;
    }

    if (scoreState.activeStaveIndex !== null && allowedIndices.includes(scoreState.activeStaveIndex)) {
      const hoveredStave = scoreState.getStaveIndexForY(y, allowedIndices);
      if (hoveredStave === null && scoreState.groups.length > 0) {
        scoreState.activeStaveIndex = null;
      } else if (hoveredStave !== null && hoveredStave !== scoreState.activeStaveIndex && scoreState.groups.length > 0) {
        scoreState.activeStaveIndex = null;
      }
    }

    if (scoreState.activeStaveIndex === null) {
      let found = false;
      for (const group of scoreState.groups) {
        if (!allowedIndices.includes(group.staveIndex ?? -1)) continue;
        
        const config = pageStaves.find((s: PageStaveConfig) => s.globalIndex === group.staveIndex);
        const staveY = config ? config.bounds.staveY : 0;
        
        const b = group.boundingBox;
        const absY = b.y + staveY;

        if (x >= b.x - 10 && x <= b.x + b.w + 10 && y >= absY - 10 && y <= absY + b.h + 10) {
          lastHoveredGroup = group;
          if (scoreState.hoveredGroupId !== group.id) {
            scoreState.hoveredGroupId = group.id; hoverAlpha.set(0.3);
          }
          found = true; break;
        }
      }
      if (!found && scoreState.hoveredGroupId !== null) {
        scoreState.hoveredGroupId = null; hoverAlpha.set(0);
      }
    }
  }

  // Видалив опечатку "return;finalizeGroup"
  function handlePointerUp(e: PointerEvent) {
    // Ігноруємо відрив пальця від екрана
    if (e.pointerType === 'touch') return; 
    
    if (!isDrawing || !canvas) return;

    isDrawing = false; canvas.releasePointerCapture(e.pointerId);
    if (currentStroke.length > 2) activeSymbolStrokes.push([...currentStroke]);
    currentStroke = [];
    groupingTimeout = setTimeout(finalizeGroup, UX.GROUPING_DELAY);
  }

  function finalizeGroup() {
    if (activeSymbolStrokes.length === 0) return;
    const simplifiedStrokes = activeSymbolStrokes.map(s => simplifyDouglasPeucker(s, 2.0)) as Stroke[];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let hasPoints = false;
    for (const stroke of simplifiedStrokes) {
      for (const p of stroke) {
        minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
        hasPoints = true;
      }
    }
    if (hasPoints) {
      const centerY = minY + (maxY - minY) / 2;
      let staveIndex = scoreState.getStaveIndexForY(centerY, allowedIndices);
      
      // Жорстка перевірка, щоб finalStaveIndex завжди був number (не null)
      const finalStaveIndex = staveIndex !== null ? staveIndex : (allowedIndices[0] || 0);
      
      const config = pageStaves.find((s: PageStaveConfig) => s.globalIndex === finalStaveIndex);
      const staveY = config ? config.bounds.staveY : 0;

      const relativeStrokes = simplifiedStrokes.map(stroke => 
        stroke.map(p => ({ ...p, y: p.y - staveY }))
      ) as Stroke[];

      const id = Math.random().toString(36).substring(2, 11);
      scoreState.addGroup({ 
        id, 
        strokes: relativeStrokes, 
        boundingBox: { x: minX, y: minY - staveY, w: maxX - minX, h: maxY - minY }, 
        staveIndex: finalStaveIndex // Тепер TypeScript задоволений!
      });
    }
    activeSymbolStrokes = [];

    // ДОДАЄМО: Після того як чорнило згрупувалося, чекаємо 2 секунди. 
    // Якщо користувач нічого не робить - ховаємо чорнило!
    idleTimeout = setTimeout(() => {
      scoreState.activeStaveIndex = null;
    }, UX.IDLE_TIMEOUT);
  }
</script>


<svelte:window onkeydown={handleKeyDown} />
<canvas bind:this={canvas} class="canvas-layer" onpointerdown={handlePointerDown} onpointermove={handlePointerMove} onpointerup={handlePointerUp} style="touch-action: none;"></canvas>
<style>

  .canvas-layer { position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: block; cursor: crosshair; }
</style>