<script lang="ts">
  import ScoreLayer from "./ScoreLayer.svelte";
  import CanvasLayer from "./CanvasLayer.svelte";
  import { scoreState } from "../state/scoreState.svelte";
  import { PAGE } from "../config/constants";
</script>

{#each scoreState.pages as page, i}
  <div class="editor-page">
    {#if i === 0}
      <header class="score-header">
        <div class="title-area">
          <h1 class="title" contenteditable="true" bind:textContent={scoreState.title}></h1>
          <h2 class="subtitle" contenteditable="true" bind:textContent={scoreState.subtitle}></h2>
        </div>
        <div class="credits-area">
          <div class="composer" contenteditable="true" bind:textContent={scoreState.composer}></div>
          <div class="arranger" contenteditable="true" bind:textContent={scoreState.arranger}></div>
        </div>
      </header>
    {/if}

    <div class="layer score-z">
      <ScoreLayer pageStaves={page} pageIndex={i} />
    </div>
    <div class="layer canvas-z">
      <CanvasLayer pageStaves={page} pageIndex={i} />
    </div>
    
    <div class="layer ui-z">      
      {#if i === scoreState.pages.length - 1}
        {@const lastConfig = page[page.length - 1]}
        {#if lastConfig && lastConfig.bounds}
          <button 
            class="add-stave-btn" 
            style="top: {(Math.min(lastConfig.bounds.bottom + 20, 1060) / PAGE.HEIGHT) * 100}%;" 
            onclick={() => scoreState.addStave()}
          >
            + Додати нотний стан
          </button>
        {/if}
      {/if}
    </div>
  </div>
{/each}

<style>
  .editor-page {
    position: relative; 
    width: 100%; 
    max-width: 794px; /* На великих моніторах аркуш не буде гігантським */
    aspect-ratio: 794 / 1123; /* Жорстко тримає пропорцію А4 */
    height: auto;
    container-type: inline-size; /* Магія для масштабування шрифтів */
    background-color: white; 
    box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
    margin: 0 auto; 
    display: grid;

/* 1. Робимо тінь трохи м'якшою, але ширшою, щоб аркуш "відірвався" від фону */
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    
    /* 2. Додаємо солідний відступ знизу між сторінками (3rem) */
    margin: 0 auto 3rem auto; 
    display: grid;
  }

  /* 3. Останньому аркушу даємо ще більше місця знизу, щоб кнопка чи ноти 
        не прилипали до краю екрана при скролі */
  .editor-page:last-child {
    margin-bottom: 6rem;

  }
  .layer { grid-area: 1 / 1; width: 100%; height: 100%; }
  
  .score-z { z-index: 1; }
  .canvas-z { z-index: 2; }
  .ui-z { z-index: 3; pointer-events: none; } 

  .add-stave-btn {
    position: absolute; left: 10%; width: 80%; 
    height: 4cqw; /* Висота кнопки відносно ширини сторінки */
    min-height: 44px;
    border: 2px dashed rgba(0, 0, 0, 0.2); border-radius: 8px;
    background: rgba(255, 255, 255, 0.8); color: rgba(0, 0, 0, 0.6);
    font-family: "Times New Roman", serif; 
    font-size: 2cqw; /* Гумовий шрифт */
    font-style: italic; cursor: pointer; transition: all 0.2s ease;
    pointer-events: auto; opacity: 0.4; 
  }
  .add-stave-btn:hover, .add-stave-btn:active { opacity: 1; background: rgba(0, 0, 0, 0.05); color: black; border-color: rgba(0, 0, 0, 0.4); border-style: solid; }

  .score-header { position: absolute; top: 5%; width: 100%; z-index: 10; pointer-events: auto; user-select: text; }
  .title-area { text-align: center; }
  
  /* Шрифти тепер масштабуються разом зі сторінкою */
  .title { font-family: "Times New Roman", serif; font-size: 5cqw; margin: 0; outline: none; }
  .subtitle { font-family: "Times New Roman", serif; font-size: 2.5cqw; margin: 0.5rem 0 0 0; outline: none; font-weight: normal; }
  .title:focus, .subtitle:focus, .composer:focus, .arranger:focus { background: rgba(0,0,0,0.02); }
  
  .credits-area { position: absolute; right: 5%; top: 0; text-align: right; font-family: "Times New Roman", serif; font-size: 1.8cqw; }
  .composer { outline: none; margin-bottom: 0.2rem; }
  .arranger { outline: none; }
</style>