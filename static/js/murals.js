// Mural map. Reads the list of photos on the page, puts each one on the map,
// and opens a larger view when one is chosen. Without this script, the list
// still works: photos open on their own, and each has a map link.
(function () {
  var items = Array.from(document.querySelectorAll(".mural-list li")).map(function (li) {
    var link = li.querySelector(".mural-photo");
    var img = link.querySelector("img");
    return { link: link, place: li.querySelector(".mural-place"), large: link.href, small: img.src, alt: img.alt, lat: +li.dataset.lat, lng: +li.dataset.lng, placed: "lat" in li.dataset };
  });
  if (!items.length) return;

  // Larger view
  var dialog = document.createElement("dialog");
  var current = 0;
  var view = null;
  if (dialog.showModal) {
    dialog.className = "mural-dialog";
    dialog.setAttribute("aria-label", "Mural photo");
    dialog.innerHTML = '<img alt=""><div><button type="button">Previous</button>' +
      '<span aria-live="polite"></span><button type="button">Next</button><button type="button">Close</button></div>';
    document.body.appendChild(dialog);
    var picture = dialog.querySelector("img");
    var count = dialog.querySelector("span");
    var buttons = dialog.querySelectorAll("button");

    view = function (index) {
      current = (index + items.length) % items.length;
      picture.src = items[current].large;
      picture.alt = items[current].alt;
      count.textContent = (current + 1) + " of " + items.length;
      if (!dialog.open) dialog.showModal();
    };
    buttons[0].addEventListener("click", function () { view(current - 1); });
    buttons[1].addEventListener("click", function () { view(current + 1); });
    buttons[2].addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft") view(current - 1);
      if (event.key === "ArrowRight") view(current + 1);
    });
    items.forEach(function (item, index) {
      item.link.addEventListener("click", function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        view(index);
      });
    });
  } else {
    view = function (index) { location.href = items[index].large; };
  }

  // Map
  var box = document.getElementById("mural-map");
  var placed = items.filter(function (item) { return item.placed; });
  if (!window.L || !placed.length) return;
  box.hidden = false;
  var map = L.map(box, { scrollWheelZoom: false });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    referrerPolicy: "strict-origin-when-cross-origin",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  var SIZE = 52;
  placed.forEach(function (item) {
    var img = document.createElement("img");
    img.src = item.small;
    img.alt = item.alt;
    item.spot = L.latLng(item.lat, item.lng);
    item.line = L.polyline([item.spot, item.spot], { className: "mural-line", interactive: false }).addTo(map);
    L.circleMarker(item.spot, { radius: 4, className: "mural-dot", interactive: false }).addTo(map);
    item.marker = L.marker(item.spot, {
      icon: L.divIcon({ html: img, className: "mural-marker", iconSize: [SIZE, SIZE] }),
      riseOnHover: true
    }).on("click", function () { view(items.indexOf(item)); }).addTo(map);
  });

  // Murals can be close together, so slide overlapping thumbnails apart. A line
  // leads from each one back to its real spot. Zooming in brings them closer.
  function arrange() {
    var gap = SIZE + 4;
    var at = placed.map(function (item) { return map.latLngToLayerPoint(item.spot); });
    for (var round = 0; round < 200; round++) {
      var moved = false;
      for (var a = 0; a < at.length; a++) {
        for (var b = a + 1; b < at.length; b++) {
          var dx = at[b].x - at[a].x, dy = at[b].y - at[a].y;
          var x = gap - Math.abs(dx), y = gap - Math.abs(dy);
          if (x <= 0.5 || y <= 0.5) continue;
          moved = true;
          if (x < y) { x = (dx < 0 ? -x : x) / 2; at[a].x -= x; at[b].x += x; }
          else { y = (dy < 0 ? -y : y) / 2; at[a].y -= y; at[b].y += y; }
        }
      }
      if (!moved) break;
    }
    placed.forEach(function (item, index) {
      var place = map.layerPointToLatLng(at[index]);
      item.marker.setLatLng(place);
      item.line.setLatLngs([item.spot, place]);
    });
  }
  map.on("zoomend", arrange);
  map.fitBounds(L.latLngBounds(placed.map(function (item) { return item.spot; })), { padding: [45, 45], maxZoom: 17 });
  arrange();
  // Enter or Space opens the chosen thumbnail. These exist only once the map has a view.
  placed.forEach(function (item) {
    item.marker.getElement().addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      view(items.indexOf(item));
    });
  });
  // "See location" zooms this map instead of leaving for openstreetmap.org.
  placed.forEach(function (item) {
    item.place.addEventListener("click", function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      map.setView(item.spot, 18, { animate: false });
      box.scrollIntoView({ block: "center" });
      item.marker.getElement().focus({ preventScroll: true });
    });
  });
  // Moving thumbnails apart can push some past the edge. Zoom out until they
  // all fit, then center them.
  function spread() {
    return L.bounds(placed.map(function (item) { return map.latLngToContainerPoint(item.marker.getLatLng()); }));
  }
  var size = map.getSize();
  for (var step = 0; step < 3; step++) {
    var needed = spread().getSize();
    if (needed.x + SIZE <= size.x && needed.y + SIZE <= size.y) break;
    map.setZoom(map.getZoom() - 1, { animate: false });
  }
  map.panBy(spread().getCenter().subtract(size.divideBy(2)), { animate: false });
})();
