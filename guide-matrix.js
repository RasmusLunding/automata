const matrixGroups = {
  source: ['Player', [
    ['rate', 'Tape speed (×)', -10, 10], ['pitch', 'Signalsmith pitch (×)', 0.0625,16,'log']
  ]],
  lowpass: ['Lowpass', [
    ['cutoff','Cutoff (Hz)',20,20000,'log']
  ]],
  doppler: ['Doppler delay', [
    ['delay','Delay time (ms)',0,1000,0.001],
    ['pitchScale','Pitch bend (%)',0,200,0.01], ['wet','Wet mix (%)',0,100,0.01]
  ]],
  feedback: ['PingPong Delay', [
    ['seconds','Delay time (ms)',10,2000,0.001],
    ['amount','Feedback (%)',0,90,0.01], ['cutoff','Lowpass cutoff (Hz)',100,20000,'log'],
    ['wet','Wet mix (%)',0,100,0.01]
  ]],
  reverb: ['Reverb', [
    ['wet','Wet mix (%)',0,100,0.01],
    ['duration','Room (s)',{choices:[0.6,1.2,2.4]}], ['preDelay','Pre-delay (ms)',0,150,0.001],
    ['damping','Damping (%)',0,100,0.01], ['maxWet','Max wet (%)',0,100,0.01]
  ]]
};
function makeGuideMatrix(panel, name, changed) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Matrix';
  button.setAttribute('aria-label', name + ' matrix');
  button.hidden = true;
  panel.querySelector('.transport').after(button);
  const popup = document.createElement('section');
  popup.setAttribute('popover','manual');
  popup.className = 'guide-matrix';
  popup.id = 'matrix-' + panel.querySelector('.player-gain').id;
  popup.setAttribute('aria-label',name + ' guide matrix');
  button.setAttribute('popovertarget', popup.id);
  document.body.append(popup);
  const head = document.createElement('header');
  const title = document.createElement('h2');
  title.textContent = name + ' · Guide matrix';
  const subtitle = document.createElement('small');
  subtitle.textContent = ' - assign parameters to guide lines';
  subtitle.style.fontSize = '0.72em';
  subtitle.style.fontWeight = 'normal';
  title.append(subtitle);
  const close = document.createElement('button');
  close.textContent = 'Close';
  close.title = 'Close Matrix (C or Esc)';
  close.setAttribute('aria-keyshortcuts', 'C Escape Shift+F2');
  close.onclick = () => popup.hidePopover();
  head.append(title, close);
  const gainLabel = document.createElement('label');
  const automatic = document.createElement('input');
  automatic.type = 'checkbox';
  automatic.checked = true;
  automatic.onchange = changed;
  gainLabel.append(automatic, ' Automatic corner gain (Gain mixing)');
  const filterLabel = document.createElement('label');
  const assignedOnly = document.createElement('input');
  assignedOnly.type = 'checkbox';
  filterLabel.append(assignedOnly, ' Show assigned only');
  const empty = document.createElement('p');
  empty.textContent = 'No parameters assigned.';
  empty.hidden = true;
  const table = document.createElement('table');
  table.innerHTML = '<thead><tr><th>Parameter</th><th>Guide line</th><th>Opposite side</th><th>Corner</th><th>Current</th></tr></thead>';
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.textContent = 'Unassign all';
  clear.disabled = true;
  popup.append(head, gainLabel, ' ', filterLabel, ' ', clear, empty, table);
  const routes = new Set();
  clear.onclick = () => {
    for (const route of routes) {
      route.source.value = '-1';
      route.fromField.disabled = route.toField.disabled = true;
      route.row.dataset.assigned = 'false';
      route.cell.textContent = '—';
      route.position = undefined;
      route.line = -1;
      delete values[route.group][route.key];
      dirty.add(route.group);
    }
    routes.clear();
    clear.disabled = true;
    filterRows();
    changed();
  };
  function filterRows() {
    for (const body of table.tBodies) {
      let count = 0;
      for (const row of body.querySelectorAll('tr[data-assigned]')) {
        row.hidden = assignedOnly.checked && row.dataset.assigned !== 'true';
        if (!row.hidden) count++;
      }
      body.hidden = count === 0;
    }
    table.hidden = assignedOnly.checked && routes.size === 0;
    empty.hidden = !table.hidden;
  }
  assignedOnly.onchange = filterRows;
  const values = {};
  const dirty = new Set();
  let active = false;
  let visible = false, lastPaint = -Infinity;
  function paint(now) {
    lastPaint = now;
    for (const r of routes) {
      const value = values[r.group][r.key];
      if (value === undefined) continue;
      const number = typeof r.unit === 'number' ? value / r.unit : value;
      const index = r.choice?.choices.indexOf(value);
      const text = r.choice?.labels ? r.choice.labels[index]
        : String(Number(number.toFixed(r.precision))) + r.suffix;
      if (r.cell.textContent !== text) r.cell.textContent = text;
    }
  }
  popup.addEventListener('beforetoggle', event => {
    visible = event.newState === 'open';
    if (!visible) return;
    for (const other of document.querySelectorAll('.guide-matrix:popover-open')) {
      if (other !== popup) other.hidePopover();
    }
    paint(performance.now());
  });
  document.addEventListener('keydown', event => {
    if (!visible || event.defaultPrevented || event.isComposing) return;
    const editing = event.target instanceof Element && (event.target.isContentEditable ||
      event.target.closest('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [role="textbox"]'));
    const plainC = event.key.toLowerCase() === 'c' && !editing && !event.shiftKey &&
      !event.ctrlKey && !event.altKey && !event.metaKey;
    const shortcut = event.key === 'F2' && event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;
    if (plainC || shortcut || event.key === 'Escape') {
      event.preventDefault();
      popup.hidePopover();
      button.focus({preventScroll:true});
    }
  });
  function endpoint(choice, low, high, value, label) {
    const field = document.createElement(choice ? 'select' : 'input');
    if (choice) choice.choices.forEach((v,i) => field.add(new Option(choice.labels?.[i] ?? String(v),String(i))));
    else {
      field.type = 'number';
      field.step = 'any';
      field.min = low;
      field.max = high;
    }
    field.value = value;
    field.setAttribute('aria-label',label);
    return field;
  }
  for (const [group,[groupName,params]] of Object.entries(matrixGroups)) {
    const body = table.createTBody();
    const groupHeading = document.createElement('th');
    groupHeading.colSpan = 5;
    groupHeading.textContent = groupName;
    body.insertRow().append(groupHeading);
    values[group] = {};
    for (const [key,label,domain,max,unit] of params) {
      const row = body.insertRow();
      row.dataset.assigned = 'false';
      row.insertCell().textContent = label;
      const source = document.createElement('select');
      const prefix = name + ' ' + groupName + ' ' + label;
      source.setAttribute('aria-label',prefix + ' guide');
      for (const [i,text] of ['Unassigned','Top','Upper right','Lower right','Lower left','Upper left'].entries())
        source.add(new Option(text,String(i-1)));
      row.insertCell().append(source);
      const choice = typeof domain === 'object' ? domain : null;
      const low = choice ? 0 : domain, high = choice ? choice.choices.length-1 : max;
      const route = {group,key,choice,unit,line:-1,from:low,to:high};
      const from = endpoint(choice,low,high,low,prefix+' at opposite side');
      const to = endpoint(choice,low,high,high,prefix+' at corner');
      Object.assign(route, {source, row, fromField:from, toField:to});
      row.insertCell().append(from);
      row.insertCell().append(to);
      route.cell = row.insertCell();
      route.cell.className = 'matrix-current';
      route.cell.textContent = '—';
      const symbol = label.match(/\(([^)]+)\)$/)?.[1];
      route.suffix = !symbol ? '' : ['×','%'].includes(symbol) ? symbol : ' ' + symbol;
      route.precision = symbol === '×' ? 4 : symbol === 'Hz' ? 0 : 1;
      const configure = () => {
        route.line = Number(source.value);
        for (const [field,prop] of [[from,'from'],[to,'to']]) {
          if (field.value !== '' && field.validity.valid) route[prop] = Number(field.value);
          field.value = route[prop];
          field.disabled = route.line < 0;
        }
        if (route.line < 0) {
          routes.delete(route);
          route.cell.textContent = '—';
          route.position = undefined;
          delete values[group][key];
        } else routes.add(route);
        clear.disabled = routes.size === 0;
        row.dataset.assigned = String(route.line >= 0);
        if (assignedOnly.checked) {
          if (route.line < 0 && row.contains(document.activeElement)) assignedOnly.focus();
          filterRows();
        }
        dirty.add(group);
        changed();
      };
      from.disabled = to.disabled = true;
      from.onchange = to.onchange = source.onchange = configure;
    }
  }
  let lastTime;
  const cached = {};
  function apply(lines, now) {
    const elapsed = lastTime === undefined ? 20 : Math.max(0, now - lastTime);
    lastTime = now;
    const alpha = -Math.expm1(-elapsed / 20);
    let settling = false;
    for (const r of active ? routes : []) {
      const t = lines[r.line];
      // Filter the normalized position before mapping it into Hz, dB or a factor.
      if (r.position === undefined) r.position = t;
      else r.position += alpha*(r.target-r.position);
      r.target = t;
      if (Math.abs(t-r.position) <= 0.00005) r.position = t;
      else settling = true;
      const linear = r.from + r.position*(r.to-r.from);
      const v = r.choice ? r.choice.choices[Math.round(linear)]
        : r.unit === 'log' ? r.from*(r.to/r.from)**r.position : linear*(r.unit || 1);
      if (values[r.group][r.key] !== v) {
        values[r.group][r.key] = v;
        dirty.add(r.group);
      }
    }
    if (visible && (now-lastPaint >= 75 || !settling)) paint(now);
    for (const group of dirty) delete cached[group];
    return settling;
  }
  return {
    apply, dirty,
    get automatic() {return !active || automatic.checked;},
    assigned(group,key) {return active && values[group][key] !== undefined;},
    source(key, manual) {return active ? values.source[key] ?? manual : manual;},
    settings(group, manual) {
      if (!active || !routes.size) return manual;
      if (cached[group]?.manual !== manual) {
        cached[group] = {manual, effective: {...manual,...values[group]}};
      }
      return cached[group].effective;
    },
    layer(on) {
      if (on === active) return;
      active = on;
      button.hidden = !on;
      if (!on) popup.hidePopover();
      for (const r of routes) dirty.add(r.group);
    }
  };
}
