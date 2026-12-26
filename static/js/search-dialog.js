// Search pop-up. Opens with Cmd+K, Ctrl+K, or the Search link in the menu.
// Without JavaScript, the Search link still goes to the search page.
(function () {
  var script = document.currentScript;
  var searchPath = new URL(script.dataset.page, location.href).pathname;
  var MAX = 30;
  var posts = null;
  var loading = null;

  var dialog = document.createElement("dialog");
  if (!dialog.showModal) return;
  dialog.className = "search-dialog";
  dialog.setAttribute("aria-label", "Search posts");
  dialog.innerHTML =
    '<form><input type="search" aria-label="Search posts" placeholder="Search posts…" autocomplete="off" autofocus>' +
    '<button type="button">Close</button></form>' +
    '<p role="status">Type to search all posts.</p><ul></ul>';
  document.body.appendChild(dialog);

  var input = dialog.querySelector("input");
  var status = dialog.querySelector("p");
  var list = dialog.querySelector("ul");

  function load() {
    if (!loading) {
      loading = fetch(script.dataset.index)
        .then(function (response) {
          if (!response.ok) throw new Error(response.status);
          return response.json();
        })
        .then(function (feed) { posts = feed.items; })
        .catch(function () { loading = null; });
    }
    return loading;
  }

  function open() {
    if (dialog.open) return;
    var menu = document.getElementById("mobile-menu-toggle");
    if (menu) menu.checked = false;
    dialog.showModal();
    input.select();
    load();
  }

  // The part of the text around the first match
  function snippet(text, words) {
    var lower = text.toLowerCase();
    var found = words.map(function (w) { return lower.indexOf(w); }).filter(function (n) { return n >= 0; });
    var start = found.length ? Math.max(0, Math.min.apply(null, found) - 50) : 0;
    if (start) start = text.indexOf(" ", start) + 1; // begin at a whole word
    return (start ? "…" : "") + text.slice(start, start + 160).trim() + (text.length > start + 160 ? "…" : "");
  }

  function show() {
    var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    list.textContent = "";
    if (!words.length) { status.textContent = "Type to search all posts."; return; }
    if (!posts) { status.textContent = "Search isn't available right now."; return; }

    function hasAll(text) {
      text = text.toLowerCase();
      return words.every(function (w) { return text.includes(w); });
    }
    var titles = [], others = [];
    posts.forEach(function (post) {
      if (hasAll(post.title)) titles.push(post);
      else if (hasAll([post.title, post.content_text, (post.tags || []).join(" ")].join(" "))) others.push(post);
    });
    var matches = titles.concat(others);
    status.textContent = matches.length === 0 ? "No posts found." :
      matches.length === 1 ? "1 post found." :
      matches.length + " posts found" + (matches.length > MAX ? ", showing the first " + MAX : "") + ".";

    matches.slice(0, MAX).forEach(function (post) {
      var date = new Date(post.date_published).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      var item = document.createElement("li");
      var link = document.createElement("a");
      var heading = document.createElement("strong");
      var text = document.createElement("span");
      link.href = post.url;
      heading.textContent = post.title || date;
      text.textContent = (post.title ? date + ": " : "") + snippet(post.content_text, words);
      link.append(heading, text);
      item.append(link);
      list.append(item);
    });
  }

  input.addEventListener("input", function () { load().then(show); });
  dialog.querySelector("button").addEventListener("click", function () { dialog.close(); });
  // Enter opens the first result
  dialog.querySelector("form").addEventListener("submit", function (event) {
    event.preventDefault();
    var first = list.querySelector("a");
    if (first) first.click();
  });
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) dialog.close();
  });
  // Up and down arrows move through the results
  dialog.addEventListener("keydown", function (event) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    var stops = [input].concat(Array.from(list.querySelectorAll("a")));
    var next = stops[stops.indexOf(document.activeElement) + (event.key === "ArrowDown" ? 1 : -1)];
    if (next) { event.preventDefault(); next.focus(); }
  });

  document.addEventListener("keydown", function (event) {
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      open();
    }
  });
  document.querySelectorAll("header a").forEach(function (link) {
    if (new URL(link.href).pathname !== searchPath) return;
    link.title = "Search (⌘K or Ctrl+K)";
    link.addEventListener("click", function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      open();
    });
  });
})();
