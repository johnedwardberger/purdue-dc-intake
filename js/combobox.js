/*
 * combobox.js: an accessible, searchable select ("combobox") with no
 * external libraries. Follows the WAI-ARIA Authoring Practices
 * "editable combobox with list autocomplete" pattern:
 *
 *   - input has role="combobox", aria-expanded, aria-controls,
 *     aria-autocomplete="list", aria-activedescendant
 *   - the popup is a role="listbox" of role="option" items
 *   - Down/Up arrows move through options (Down opens the list),
 *     Enter picks the highlighted option, Escape closes the list (a second
 *     Escape clears the text), Tab leaves normally
 *   - the number of results is announced in a polite live region
 *   - options respond to touch and mouse
 *
 * Expected markup (see index.html):
 *   <div class="combo" data-combo>
 *     <input class="input combo__input" id="X" role="combobox" ...>
 *     <button class="combo__toggle" type="button" tabindex="-1" ...>
 *     <ul class="combo__list" id="X-listbox" role="listbox" hidden></ul>
 *     <p class="visually-hidden" id="X-status" aria-live="polite"></p>
 *     <input type="hidden" name="...">   (holds the chosen option id)
 *   </div>
 */
(function (PDC) {
  "use strict";

  var uid = 0;
  var MAX_SHOWN = 80; // keep long lists fast; typing narrows them

  /**
   * @param {HTMLElement} root  the [data-combo] element
   * @param {object} opts
   *   options:     array of {id, label, sublabel, search, squashed, abbr, name}
   *   otherOption: label for a final "Other / not listed" option (optional)
   *   onChange:    function(id) called when the chosen value changes
   */
  function Combobox(root, opts) {
    this.root = root;
    this.input = root.querySelector(".combo__input");
    this.list = root.querySelector(".combo__list");
    this.toggle = root.querySelector(".combo__toggle");
    this.status = root.querySelector("[aria-live]");
    this.hidden = root.querySelector("input[type=hidden]");
    this.onChange = opts.onChange || function () {};
    this.otherLabel = opts.otherOption || "";
    this.value = "";
    this.shown = [];
    this.active = -1;
    this.announceTimer = null;
    this.prefix = "cbo" + (++uid) + "-";
    this.setOptions(opts.options || []);

    this.input.setAttribute("role", "combobox");
    this.input.setAttribute("aria-autocomplete", "list");
    this.input.setAttribute("aria-expanded", "false");
    this.input.setAttribute("aria-controls", this.list.id);
    this.input.setAttribute("autocomplete", "off");
    this.list.setAttribute("role", "listbox");

    var self = this;
    this.input.addEventListener("input", function () {
      self.open(self.input.value);
      if (self.value && self.input.value !== self.labelFor(self.value)) self.commit("", true);
    });
    this.input.addEventListener("keydown", function (e) { self.onKey(e); });
    this.input.addEventListener("click", function () { if (!self.isOpen()) self.open(self.queryText()); });
    this.input.addEventListener("blur", function () {
      // Delay so a click on an option registers first.
      setTimeout(function () { if (document.activeElement !== self.input) self.close(true); }, 150);
    });
    this.toggle.addEventListener("click", function () {
      if (self.isOpen()) { self.close(); } else { self.open(""); }
      self.input.focus();
    });
    // Keep focus in the input while choosing (mouse and touch).
    this.list.addEventListener("mousedown", function (e) { e.preventDefault(); });
    this.list.addEventListener("click", function (e) {
      var li = e.target.closest("[role=option]");
      if (li) self.choose(Number(li.dataset.index));
    });
  }

  Combobox.prototype.setOptions = function (options) {
    this.options = options;
    this.byId = {};
    var self = this;
    options.forEach(function (o) { self.byId[o.id] = o; });
    if (this.otherLabel) this.byId.other = { id: "other", label: this.otherLabel };
  };

  Combobox.prototype.labelFor = function (id) { return this.byId[id] ? this.byId[id].label : ""; };
  Combobox.prototype.isOpen = function () { return !this.list.hidden; };
  Combobox.prototype.queryText = function () {
    return this.value && this.input.value === this.labelFor(this.value) ? "" : this.input.value;
  };

  Combobox.prototype.open = function (query) {
    var matches = PDC.agencies.search(this.options, query);
    // Some options (e.g. sub-agencies in the department box) only appear when searching.
    if (!PDC.agencies.normalize(query)) matches = matches.filter(function (o) { return !o.onlyWhenSearching; });
    var total = matches.length;
    this.shown = matches.slice(0, MAX_SHOWN);
    if (this.otherLabel) this.shown.push(this.byId.other);
    var self = this;
    this.list.innerHTML = this.shown.map(function (o, i) {
      var selected = o.id === self.value;
      return PDC.html`<li role="option" id="${self.prefix + i}" data-index="${i}" class="combo__option${o.id === "other" ? " combo__option--other" : ""}" aria-selected="${selected ? "true" : "false"}">
        <span class="combo__label">${o.label}</span>${o.sublabel ? PDC.html`<span class="combo__sub">${o.sublabel}</span>` : ""}</li>`;
    }).join("") + (total > MAX_SHOWN
      ? PDC.html`<li class="combo__more" role="presentation">Showing ${MAX_SHOWN} of ${total}. Type to narrow the list.</li>` : "");
    this.list.hidden = false;
    this.input.setAttribute("aria-expanded", "true");
    // Highlight the current value, or the first result while typing.
    var current = this.shown.map(function (o) { return o.id; }).indexOf(this.value);
    // Typing "other" highlights the "Other / not listed" choice when nothing else matches.
    var q = PDC.agencies.normalize(query);
    var otherHit = this.otherLabel && !total && q && PDC.agencies.normalize(this.otherLabel).indexOf(q) === 0;
    this.setActive(current !== -1 ? current : (q && total ? 0 : otherHit ? this.shown.length - 1 : -1));
    this.announce(total, query);
  };

  Combobox.prototype.close = function (fromBlur) {
    if (fromBlur) this.resolveTyped();
    this.list.hidden = true;
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
    this.active = -1;
  };

  /** On leaving the field: accept typed text that exactly names one option. */
  Combobox.prototype.resolveTyped = function () {
    var text = this.input.value;
    if (!text || (this.value && text === this.labelFor(this.value))) return;
    var q = PDC.agencies.normalize(text);
    var exact = this.options.filter(function (o) {
      return PDC.agencies.normalize(o.label) === q || PDC.agencies.normalize(o.name) === q || (o.abbr && o.abbr === q);
    });
    if (exact.length === 1) this.commit(exact[0].id);
  };

  Combobox.prototype.setActive = function (i) {
    var items = this.list.querySelectorAll("[role=option]");
    if (this.active > -1 && items[this.active]) items[this.active].classList.remove("is-active");
    this.active = i;
    if (i > -1 && items[i]) {
      items[i].classList.add("is-active");
      this.input.setAttribute("aria-activedescendant", items[i].id);
      var li = items[i], box = this.list;
      if (li.offsetTop < box.scrollTop) box.scrollTop = li.offsetTop;
      else if (li.offsetTop + li.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = li.offsetTop + li.offsetHeight - box.clientHeight;
    } else {
      this.input.removeAttribute("aria-activedescendant");
    }
  };

  Combobox.prototype.onKey = function (e) {
    var n = this.shown.length;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!this.isOpen()) { this.open(this.queryText()); if (this.active === -1 && this.shown.length) this.setActive(0); return; }
        this.setActive(Math.min(this.active + 1, this.shown.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        if (!this.isOpen()) { this.open(this.queryText()); this.setActive(this.shown.length - 1); return; }
        this.setActive(Math.max(this.active - 1, 0));
        break;
      case "Enter":
        if (this.isOpen() && this.active > -1) { e.preventDefault(); this.choose(this.active); }
        else if (this.isOpen()) { e.preventDefault(); }
        break;
      case "Escape":
        if (this.isOpen()) { e.preventDefault(); this.close(); }
        else if (this.input.value) { e.preventDefault(); this.input.value = ""; this.commit(""); }
        break;
      case "Tab":
        if (this.isOpen()) this.close(true);
        break;
    }
  };

  Combobox.prototype.choose = function (i) {
    var o = this.shown[i];
    if (!o) return;
    this.input.value = o.label;
    this.close();
    this.commit(o.id);
  };

  /** Set the chosen id, update the hidden input, and notify. */
  Combobox.prototype.commit = function (id, keepText) {
    var changed = id !== this.value;
    this.value = id;
    if (this.hidden) this.hidden.value = id;
    if (!keepText) this.input.value = id ? this.labelFor(id) : (this.isOpen() ? this.input.value : "");
    if (changed) {
      this.onChange(id);
      this.hidden && this.hidden.dispatchEvent(new Event("change", { bubbles: true }));
    }
  };

  /** Set the value from code (e.g. restoring a saved draft). Doesn't call onChange. */
  Combobox.prototype.setValue = function (id) {
    this.value = this.byId[id] ? id : "";
    if (this.hidden) this.hidden.value = this.value;
    this.input.value = this.value ? this.labelFor(this.value) : "";
  };

  Combobox.prototype.clear = function () { this.setValue(""); this.close(); };

  Combobox.prototype.announce = function (total, query) {
    var self = this;
    clearTimeout(this.announceTimer);
    this.announceTimer = setTimeout(function () {
      var extra = self.otherLabel ? " Or choose " + self.otherLabel + "." : "";
      self.status.textContent = total === 0
        ? "No results for " + query + "." + extra
        : total + (total === 1 ? " result" : " results") + " available. Use up and down arrows to review, Enter to choose." + extra;
    }, 350);
  };

  PDC.Combobox = Combobox;
})(window.PDC = window.PDC || {});
