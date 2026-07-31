<script lang="ts">
  import { scoreState } from "../state/scoreState.svelte";
  import { Renderer, Stave, StaveNote, TickContext } from "vexflow";
  import { PAGE } from "../config/constants";

  let { pageStaves, pageIndex } = $props<{ 
    // Тепер pageStaves містить готовий об'єкт bounds!
    pageStaves: { topLedgers: number; bottomLedgers: number; globalIndex: number; bounds: any }[],
    pageIndex: number 
  }>();

  let vexContainer: HTMLDivElement | undefined = $state();

  $effect(() => {
    if (!vexContainer) return;
    vexContainer.innerHTML = "";
    
    const internalWidth = PAGE.WIDTH;
    const internalHeight = PAGE.HEIGHT;

    try {
      const renderer = new Renderer(vexContainer, Renderer.Backends.SVG);
      renderer.resize(internalWidth, internalHeight);
      const context = renderer.getContext();
      
      const svg = (context as any).svg;
      if (svg) {
        svg.setAttribute("viewBox", `0 0 ${internalWidth} ${internalHeight}`);
        svg.style.width = "100%";
        svg.style.height = "100%";
      }

      const staves: Stave[] = [];

      // 1. Рендеримо стани за готовими координатами
      pageStaves.forEach((config) => {
        const stave = new Stave(20, config.bounds.staveY, internalWidth - 40);
        //stave.addClef("treble");
        stave.setContext(context).draw();
        staves.push(stave);
      });

      // 2. Рендеримо ноти
      if (scoreState.groups.length > 0) {
        const notesWithPosition = Array.from({ length: pageStaves.length }, () => [] as any[]);

        for (const group of scoreState.groups) {
          if (!group.result) continue;
          const staveLocalIndex = pageStaves.findIndex(s => s.globalIndex === group.staveIndex);
          if (staveLocalIndex === -1) continue;

          const rawPitch = group.result.pitch || "C4";
          const rawDuration = group.result.duration || "q";
          const pitch = rawPitch.replace(/(\d)/, "/$1");
          const note = new StaveNote({ keys: [pitch], duration: rawDuration });

          notesWithPosition[staveLocalIndex].push({
            note,
            absoluteX: group.boundingBox.x + (group.boundingBox.w / 2)
          });
        }

        pageStaves.forEach((config, i) => {
          if (notesWithPosition[i].length > 0) {
            const staveGroup = context.openGroup();
            staveGroup.style.opacity = scoreState.activeStaveIndex === config.globalIndex ? "0" : "1";
            staveGroup.style.transition = "opacity 0.3s ease";
            
            const stave = staves[i];
            notesWithPosition[i].sort((a, b) => a.absoluteX - b.absoluteX);

            notesWithPosition[i].forEach(item => {
              item.note.setStave(stave).setContext(context);
              const tc = new TickContext().addTickable(item.note).preFormat();
              const noteWidth = item.note.getWidth();
              tc.setX(item.absoluteX - stave.getNoteStartX() - (noteWidth / 2));
              item.note.draw();
            });
            context.closeGroup();
          }
        });
      }
    } catch (error) {
      console.error("VexFlow Error:", error);
    }
  });
</script>

<div class="score-layer">
  <div class="vex-container" bind:this={vexContainer}></div>

{#each pageStaves as config}
    <div 
      class="stave-select-zone" 
      style="top: {(config.bounds.top / 1123) * 100}%; height: {((config.bounds.bottom - config.bounds.top) / 1123) * 100}%;"
      onmousedown={() => scoreState.selectStave(config.globalIndex)}
      class:selected={scoreState.selectedStaveIndex === config.globalIndex}
    ></div>
    <div class="boundary-line" style="top: {(config.bounds.top / 1123) * 100}%;"></div>
    <div class="boundary-line" style="top: {(config.bounds.bottom / 1123) * 100}%;"></div>
  {/each}

  {#if pageIndex === scoreState.pages.length - 1}
    {@const lastConfig = pageStaves[pageStaves.length - 1]}
    {#if lastConfig}
      <button 
        class="add-stave-btn" 
        style="top: {Math.min(lastConfig.bounds.bottom + 20, 1060)}px;" 
        onclick={() => scoreState.addStave()}
      >
        + Додати нотний стан
      </button>
    {/if}
  {/if}
</div>

<style>
  .score-layer { width: 100%; height: 100%; position: relative; pointer-events: none; }
  .vex-container { width: 100%; height: 100%; }
  
  .stave-select-zone {
    position: absolute; left: 5%; width: 90%; cursor: pointer;
    pointer-events: auto; z-index: 10;
  }
  .stave-select-zone.selected { background-color: rgba(0, 120, 255, 0.03); }
  
  .boundary-line {
    position: absolute; left: 5%; width: 90%; height: 1px;
    border-top: 2px dashed rgba(0, 0, 0, 0.15); pointer-events: none; z-index: 5;
  }
  
  .add-stave-btn {
    position: absolute; left: 10%; width: 80%; height: 40px;
    border: 2px dashed rgba(0, 0, 0, 0.15); border-radius: 8px;
    background: transparent; color: rgba(0, 0, 0, 0.4);
    font-family: "Times New Roman", serif; font-size: 1.2rem; font-style: italic;
    cursor: pointer; opacity: 0; transition: all 0.2s ease-in-out;
    pointer-events: auto; z-index: 20;
  }
  .add-stave-btn:hover {
    opacity: 1; background: rgba(0, 0, 0, 0.02);
    border-color: rgba(0, 0, 0, 0.4); color: rgba(0, 0, 0, 0.8);
  }
</style>