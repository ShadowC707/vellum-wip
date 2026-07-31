<script lang="ts">
  import { scoreState } from '../state/scoreState.svelte';

  let fileInput: HTMLInputElement;

  function handleFileOpen() {
    fileInput.click();
  }

  function onFileChange(event: Event) {
    const target = event.target as HTMLInputElement;
    if (target.files && target.files[0]) {
      const file = target.files[0];
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        scoreState.importJSON(content);
      };
      reader.readAsText(file);
    }
  }

   // ДОДАЄМО: Динамічні мінімуми на основі реального чорнила
  let minLimits = $derived(scoreState.getMinRequiredLedgers(scoreState.selectedStaveIndex));
  let minTop = $derived(Math.max(1, minLimits.minTop));
  let minBottom = $derived(Math.max(1, minLimits.minBottom));
</script>

<div class="toolbar">
  <h2>Vellum</h2>

  <div class="project-actions">
    <button class="action-btn" onclick={() => scoreState.exportJSON()}>
      💾 Зберегти (.vellum)
    </button>
    <button class="action-btn" onclick={handleFileOpen}>
      📂 Відкрити
    </button>
    <input 
      type="file" 
      accept=".vellum,.json" 
      style="display: none;" 
      bind:this={fileInput} 
      onchange={onFileChange}
    />
  </div>

  <hr />

  <div class="control-group">
    <label>Заголовок:</label>
    <input type="text" bind:value={scoreState.title} placeholder="Назва твору" />
  </div>

  <div class="control-group">
    <label>Обрати стан (0-{scoreState.staveConfigs.length - 1}):</label>
    <input type="number" min="0" max={scoreState.staveConfigs.length - 1} bind:value={scoreState.selectedStaveIndex} />
  </div>
  
 <div class="control-group">
    <label>Додаткові лінії (Верх): {scoreState.staveConfigs[scoreState.selectedStaveIndex].topLedgers}</label>
    <input 
      type="range" 
      min={minTop} 
      max={Math.max(15, minTop)} 
      step="1" 
      bind:value={scoreState.staveConfigs[scoreState.selectedStaveIndex].topLedgers} 
    />
  </div>

  <div class="control-group">
    <label>Додаткові лінії (Низ): {scoreState.staveConfigs[scoreState.selectedStaveIndex].bottomLedgers}</label>
    <input 
      type="range" 
      min={minBottom} 
      max={Math.max(10, minBottom)} 
      step="1" 
      bind:value={scoreState.staveConfigs[scoreState.selectedStaveIndex].bottomLedgers} 
    />
  </div>

  <div class="control-group">
    <label>Дефолт нових станів (Верх): {scoreState.defaultTopLedgers}</label>
    <input type="range" min="1" max="15" step="1" bind:value={scoreState.defaultTopLedgers} />
  </div>

  <div class="control-group">
    <label>Дефолт нових станів (Низ): {scoreState.defaultBottomLedgers}</label>
    <input type="range" min="1" max="10" step="1" bind:value={scoreState.defaultBottomLedgers} />
  </div>
</div>

<style>
  .toolbar { 
    padding: 1rem; 
    background-color: #f4f4f4; 
    height: 100%; 
    border-right: 1px solid #ccc; 
    width: 280px; 
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  
  .project-actions {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }

  .action-btn {
    padding: 0.5rem;
    cursor: pointer;
    background: #fff;
    border: 1px solid #ccc;
    border-radius: 4px;
    font-weight: bold;
    text-align: left;
  }

  .action-btn:hover {
    background: #e9e9e9;
  }

  .control-group { margin-top: 1rem; display: flex; flex-direction: column; gap: 0.3rem; }
  label { font-family: sans-serif; font-size: 0.85rem; font-weight: bold; }
  input[type="range"] { width: 100%; cursor: pointer; }
  input[type="number"], input[type="text"] { padding: 0.3rem; border: 1px solid #ccc; border-radius: 4px; }
  hr { width: 100%; border: 0; border-top: 1px solid #ccc; margin: 0.5rem 0; }
</style>