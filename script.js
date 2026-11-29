(() => {
  "use strict";

  const root = document.documentElement;
  const projects = [...document.querySelectorAll(".project")];
  const help = document.querySelector("#help");
  const nav = document.querySelector(".top nav");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const make = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content) node.textContent = content;
    return node;
  };
  const read = key => {
    try { return localStorage.getItem(key); } catch { return null; }
  };
  const save = (key, value) => {
    try { localStorage.setItem(key, value); } catch {}
  };

  const status = make("div", "toast");
  status.setAttribute("role", "status");
  document.body.append(status);
  let dismissToast;
  function toast(message) {
    clearTimeout(dismissToast);
    status.textContent = message;
    status.classList.add("show");
    dismissToast = setTimeout(() => status.classList.remove("show"), 2300);
  }
  addEventListener("gw:toast", event => toast(event.detail));

  const theme = make("button", "theme");
  theme.type = "button";
  theme.setAttribute("aria-label", "Light theme");
  theme.innerHTML = '<span class="ico" aria-hidden="true">◐</span> Theme';
  const isLight = () => root.dataset.theme === "light";
  theme.setAttribute("aria-pressed", String(isLight()));
  function toggleTheme() {
    const next = isLight() ? "dark" : "light";
    root.dataset.theme = next;
    theme.setAttribute("aria-pressed", String(next === "light"));
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "light" ? "#f3f2f7" : "#10121a");
    save("theme", next);
  }
  if (isLight()) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#f3f2f7");
  theme.addEventListener("click", toggleTheme);
  nav?.append(theme);

  async function copyCommand(command) {
    try {
      await navigator.clipboard.writeText(command.textContent.trim());
      toast("Command copied");
      return true;
    } catch {
      return false;
    }
  }

  function selectCommand(command) {
    const range = document.createRange();
    range.selectNodeContents(command);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    toast("Command selected. Use your browser’s Copy action.");
  }

  for (const command of document.querySelectorAll("pre.cmd")) {
    const wrapper = make("div", "cmdwrap");
    const button = make("button", "copy", "Copy");
    button.type = "button";
    button.setAttribute("aria-label", "Copy command");
    command.replaceWith(wrapper);
    wrapper.append(command, button);
    button.addEventListener("click", async () => {
      if (!await copyCommand(command)) selectCommand(command);
    });
  }

  const shots = [...document.querySelectorAll(".shot")];
  if (shots.length) {
    const viewer = make("dialog", "lb");
    viewer.setAttribute("aria-label", "Project screenshot");
    viewer.innerHTML = '<form method="dialog"><button class="button secondary" autofocus>Close screenshot</button></form><img alt="">';
    document.body.append(viewer);
    viewer.addEventListener("click", event => { if (event.target === viewer) viewer.close(); });
    const image = viewer.querySelector("img");
    for (const shot of shots) {
      const button = make("button", "zoombtn");
      button.type = "button";
      button.setAttribute("aria-label", "Enlarge " + shot.closest(".project").querySelector(".pn").textContent + " screenshot");
      shot.replaceWith(button);
      button.append(shot);
      button.addEventListener("click", () => {
        image.src = shot.currentSrc || shot.src;
        image.alt = shot.alt;
        viewer.showModal();
      });
    }
  }

  const behavior = () => reduceMotion.matches ? "instant" : "smooth";
  const jump = top => scrollTo({ top, behavior: behavior() });
  function go(project) {
    project.querySelector(".pn").focus({ preventScroll: true });
    project.scrollIntoView({ behavior: behavior(), block: "start" });
  }
  function currentProject() {
    const focused = document.activeElement.closest(".project");
    if (focused) {
      const { top, bottom } = focused.getBoundingClientRect();
      if (top < innerHeight && bottom > 0) return projects.indexOf(focused);
    }
    return projects.findLastIndex(project => project.getBoundingClientRect().top <= innerHeight * .45);
  }

  const shortcuts = document.querySelector("#single-keys");
  if (shortcuts) {
    shortcuts.checked = read("gw.singleKeys") !== "off";
    shortcuts.addEventListener("change", () => save("gw.singleKeys", shortcuts.checked ? "on" : "off"));
    const keysButton = document.querySelector("#keys-button");
    keysButton.hidden = false;
    keysButton.addEventListener("click", () => help.showModal());
    help.addEventListener("click", event => { if (event.target === help) help.close(); });
  }

  let openPalette;
  if (projects.length) {
    const palette = make("dialog", "pal");
    palette.setAttribute("aria-label", "Search projects and commands");
    palette.innerHTML = `
      <div class="pin">
        <input type="text" role="combobox" aria-label="Search projects and commands" aria-autocomplete="list" aria-controls="command-list" aria-expanded="true" autocomplete="off" spellcheck="false" placeholder="Search projects and commands">
        <span class="cnt" role="status"></span>
      </div>
      <ul id="command-list" role="listbox" aria-label="Commands"></ul>
      <div class="pprev" aria-hidden="true"></div>
      <div class="phint">
        <span><kbd>↑</kbd><kbd>↓</kbd> Move <kbd>Enter</kbd> Run</span>
        <form method="dialog"><button class="theme">Close search</button></form>
      </div>`;
    document.body.append(palette);
    const input = palette.querySelector("input");
    const list = palette.querySelector("ul");
    const count = palette.querySelector(".cnt");
    const preview = palette.querySelector(".pprev");
    const search = make("button", "theme", "Search");
    search.type = "button";
    search.setAttribute("aria-keyshortcuts", "Control+K Meta+K");
    nav?.insertBefore(search, theme);

    const entries = [];
    projects.forEach((project, index) => {
      const link = project.querySelector(".pn");
      const name = link.textContent;
      const description = project.querySelector(".tagline").textContent;
      const command = project.querySelector(".cmd");
      const screenshot = project.querySelector(".zoombtn");
      entries.push({ label: name, hint: index < 9 ? String(index + 1) : "", description, run: () => go(project) });
      entries.push({ label: (link.origin === location.origin ? "Open " : "Source for ") + name, hint: link.origin === location.origin ? "App" : "GitHub", description: link.href, lookup: true, run: () => { location.href = link.href; } });
      if (command) entries.push({
        label: "Copy install command for " + name, hint: "Copy", description: command.textContent.trim(), lookup: true,
        async run() {
          if (await copyCommand(command)) return;
          command.closest("details").open = true;
          go(project);
          selectCommand(command);
        }
      });
      if (screenshot) entries.push({ label: "Enlarge " + name + " screenshot", hint: "View", lookup: true, run: () => {
        const details = screenshot.closest("details");
        if (details) details.open = true;
        go(project);
        screenshot.focus({ preventScroll: true });
        screenshot.click();
      } });
    });
    entries.push(
      { label: "Toggle theme", hint: "t", run: toggleTheme },
      { label: "Keyboard shortcuts", hint: "?", run: () => help?.showModal() },
      { label: "Back to top", hint: "g", run: () => jump(0) },
      { label: "Go to footer", hint: "G", run: () => jump(root.scrollHeight) },
      { label: "Open GitHub profile", hint: "GitHub", run: () => { location.href = "https://github.com/gloomyweather"; } }
    );

    let results = [];
    let selected = 0;
    function score(query, value) {
      const full = value.toLowerCase();
      if (full.includes(query)) return full.startsWith(query) ? 3 : 2;
      let next = 0;
      for (const char of full) if (char === query[next]) next++;
      return next === query.length ? 1 : 0;
    }
    function select(index) {
      selected = index;
      for (const [i, item] of [...list.children].entries()) {
        item.classList.toggle("sel", Boolean(item.id) && i === index);
        if (item.id) item.setAttribute("aria-selected", String(i === index));
      }
      const item = list.children[index];
      if (!item?.id) {
        input.removeAttribute("aria-activedescendant");
        preview.hidden = true;
        return;
      }
      input.setAttribute("aria-activedescendant", item.id);
      if (palette.open) item.scrollIntoView({ block: "nearest" });
      preview.textContent = results[index].description || "";
      preview.hidden = !preview.textContent;
    }
    function run(index) {
      const entry = results[index];
      if (!entry) return;
      palette.close();
      entry.run();
    }
    function render() {
      const query = input.value.trim().toLowerCase();
      results = query
        ? entries.map(entry => ({ entry, rank: score(query, entry.label) * 10 + score(query, entry.description || "") }))
          .filter(result => result.rank > 0).sort((a, b) => b.rank - a.rank).map(result => result.entry)
        : entries.filter(entry => !entry.lookup);
      list.replaceChildren(...results.map((entry, index) => {
        const item = make("li");
        item.id = "command-" + index;
        item.setAttribute("role", "option");
        item.append(make("span", "", entry.label), make("span", "k", entry.hint));
        item.addEventListener("click", () => run(index));
        return item;
      }));
      if (!results.length) {
        const empty = make("li", "none", "No matching projects or commands.");
        empty.setAttribute("role", "option");
        empty.setAttribute("aria-disabled", "true");
        list.append(empty);
      }
      count.textContent = query ? String(results.length) + (results.length === 1 ? " result" : " results") : "";
      select(0);
    }

    openPalette = () => {
      input.value = "";
      palette.showModal();
      render();
      input.focus();
    };
    search.addEventListener("click", openPalette);
    input.addEventListener("input", render);
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (results.length) select((selected + results.length + (event.key === "ArrowDown" ? 1 : -1)) % results.length);
      } else if (event.key === "Enter") {
        event.preventDefault();
        run(selected);
      }
    });
    palette.addEventListener("click", event => { if (event.target === palette) palette.close(); });
  }

  addEventListener("keydown", event => {
    if (event.defaultPrevented || event.altKey || document.querySelector("dialog[open]")) return;
    const key = event.key;
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "k" && openPalette) {
      event.preventDefault();
      openPalette();
      return;
    }
    if (event.ctrlKey || event.metaKey || !shortcuts?.checked || event.target.closest("input, textarea, select, [contenteditable=true]")) return;
    if (key === "/" && openPalette) openPalette();
    else if (key === "?") help.showModal();
    else if (key === "t") toggleTheme();
    else if (key === "g") jump(0);
    else if (key === "G") jump(root.scrollHeight);
    else if (key === "j" || key === "k") {
      const next = projects[currentProject() + (key === "j" ? 1 : -1)];
      if (next) go(next);
      else jump(key === "j" ? root.scrollHeight : 0);
    } else if (/^[1-9]$/.test(key) && projects[Number(key) - 1]) go(projects[Number(key) - 1]);
    else return;
    event.preventDefault();
  });

  const path = document.querySelector("#path");
  if (path) {
    let name = location.pathname;
    try { name = decodeURIComponent(name); } catch {}
    path.textContent = name;
    path.hidden = false;
  }
})();
