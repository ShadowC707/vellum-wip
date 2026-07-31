<script lang="ts">
  import Toolbar from "./lib/components/Toolbar.svelte";
  import Editor from "./lib/components/Editor.svelte";
  import { scoreState } from "./lib/state/scoreState.svelte";
 
</script>

<svelte:window onpointerdown={(e) => {
  if (e.pointerType === 'touch') {
    scoreState.activeStaveIndex = null;
  }
}} />

<main class="app-container">
  <aside class="sidebar" class:hidden={!scoreState.isToolbarVisible}>
    <Toolbar />
  </aside>
  
  <button 
    class="toggle-btn" 
    class:shifted={!scoreState.isToolbarVisible}
    onclick={() => scoreState.isToolbarVisible = !scoreState.isToolbarVisible}
    title={scoreState.isToolbarVisible ? "Сховати панель" : "Показати панель"}
  >
    {scoreState.isToolbarVisible ? "◀" : "☰"}
  </button>

  <section class="content" class:full-width={!scoreState.isToolbarVisible}>
    <Editor />
  </section>
</main>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    font-family: sans-serif;
    background-color: #e0e0e0;
    /*overflow: hidden; /* Prevent global scrolling ?????*/
    /* ДОДАНО: */
    touch-action: none; /* Блокує системні жести (pull-to-refresh, swipe-to-go-back) */
    overscroll-behavior: none; /* Блокує "пружинний" ефект відскоку при скролі сторінки */
  }

  .app-container {
    display: flex;
    height: 100vh;
    width: 100vw;
    position: relative;
  }

  .sidebar {
    width: 280px;
    height: 100%;
    flex-shrink: 0;
    transition: margin-left 0.3s ease;
    z-index: 10;
  }

  .sidebar.hidden {
    margin-left: -280px;
  }

  .toggle-btn {
    position: absolute;
    left: 280px;
    top: 20px;
    z-index: 20;
    background: white;
    border: 1px solid #ccc;
    border-left: none;
    padding: 10px 15px;
    cursor: pointer;
    border-radius: 0 4px 4px 0;
    transition: left 0.3s ease;
    box-shadow: 2px 2px 5px rgba(0,0,0,0.1);
  }

  .toggle-btn.shifted {
    left: 0;
  }

  .content {
    flex-grow: 1;
    height: 100%;
    overflow-y: auto;
    padding: 1rem;
    box-sizing: border-box;
    transition: width 0.3s ease;
  }

  .content.full-width {
    width: 100%;
  }
</style>
