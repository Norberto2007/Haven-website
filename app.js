const STORAGE_KEY = "havenPlanner.v1";
const TUTORIAL_KEY = "havenPlanner.tutorialComplete.v1";
const DEFAULT_MILESTONES = ["Planning", "Buying materials", "Work in progress", "Final checks", "Completed"];
const blankState = () => ({ projectName: "My Home Project", plannedBudget: 0, expenses: [], materials: [], tasks: [], measurements: [], milestones: DEFAULT_MILESTONES.map(name => ({ name, complete: false })) });

function sampleState() {
  const today = new Date();
  const dateOffset = days => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };
  return {
    projectName: "Kitchen Refresh",
    plannedBudget: 8500,
    expenses: [
      { description: "Cabinet hardware", category: "Materials", estimated: 240, actual: 218.50, paid: true },
      { description: "Interior paint and primer", category: "Materials", estimated: 380, actual: 0, paid: false },
      { description: "Lighting fixtures", category: "Materials", estimated: 620, actual: 575, paid: true },
      { description: "Plumbing labor allowance", category: "Labor", estimated: 950, actual: 0, paid: false },
      { description: "Flooring installation allowance", category: "Labor", estimated: 1450, actual: 0, paid: false }
    ],
    materials: [
      { name: "Cabinet pulls", area: "Kitchen", qty: 18, unit: "each", price: 12.14, status: "Purchased" },
      { name: "Wall paint", area: "Kitchen", qty: 2, unit: "gallon", price: 48, status: "Needed" },
      { name: "Pendant light", area: "Island", qty: 2, unit: "each", price: 165, status: "Ordered" },
      { name: "Tile backsplash", area: "Back wall", qty: 32, unit: "sq ft", price: 9.5, status: "Needed" }
    ],
    tasks: [
      { name: "Confirm layout and project scope", area: "Kitchen", priority: "High", due: dateOffset(1), status: "Complete" },
      { name: "Choose paint color", area: "Kitchen", priority: "Medium", due: dateOffset(3), status: "Complete" },
      { name: "Order cabinet hardware", area: "Kitchen", priority: "High", due: dateOffset(5), status: "In progress" },
      { name: "Prepare walls for painting", area: "Kitchen", priority: "Medium", due: dateOffset(9), status: "Not started" },
      { name: "Install backsplash", area: "Kitchen", priority: "Low", due: dateOffset(14), status: "Waiting" },
      { name: "Final project walkthrough", area: "Kitchen", priority: "Low", due: dateOffset(21), status: "Not started" }
    ],
    measurements: [
      { area: "Kitchen", item: "Main floor area", length: 14, width: 11, height: "", unit: "ft", notes: "Illustrative sample dimensions; verify on site." },
      { area: "Kitchen", item: "Back wall", length: 11, width: "", height: 8, unit: "ft", notes: "Example wall dimensions for planning." },
      { area: "Island", item: "Countertop", length: 6, width: 3, height: 3, unit: "ft", notes: "Example only. Confirm before ordering." }
    ],
    milestones: DEFAULT_MILESTONES.map((name, index) => ({ name, complete: index === 0 }))
  };
}

let tutorialPending = false;
let tutorialMode = "first";
let tutorialSavedState = null;
let state = loadState();
let currentView = "overview";
let modalType = null;
let editingIndex = null;
let toastTimer;

function loadState() {
  try {
    const savedText = localStorage.getItem(STORAGE_KEY);
    const tutorialComplete = localStorage.getItem(TUTORIAL_KEY) === "true";
    if (!tutorialComplete) {
      if (savedText) {
        const saved = { ...blankState(), ...JSON.parse(savedText) };
        const looksLikeOldDemo = saved.projectName === "Kitchen Refresh" && saved.expenses.length === 5 && saved.materials.length === 4 && saved.tasks.length === 6 && saved.measurements.length === 3;
        const looksLikeUnusedWorkspace = saved.projectName === "My Home Project" && !saved.expenses.length && !saved.materials.length && !saved.tasks.length && !saved.measurements.length;
        if (!looksLikeOldDemo && !looksLikeUnusedWorkspace) {
          localStorage.setItem(TUTORIAL_KEY, "true");
          return saved;
        }
      }
      tutorialPending = true;
      return sampleState();
    }
    if (!savedText) return blankState();
    const loaded = { ...blankState(), ...JSON.parse(savedText) };
    if (!Array.isArray(loaded.milestones) || !loaded.milestones.length) loaded.milestones = DEFAULT_MILESTONES.map(name => ({ name, complete: false }));
    return loaded;
  } catch {
    tutorialPending = true;
    return sampleState();
  }
}
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderAll();
    const status = document.querySelector(".local-save");
    if (status) status.innerHTML = '<span class="status-dot"></span> Saved on this device';
  } catch {
    showToast("Your browser could not save this change. Please export a backup.");
  }
}
function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(Number(value) || 0);
}
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2300);
}
function setView(view) {
  currentView = view;
  document.querySelectorAll(".view").forEach(el => el.classList.toggle("active", el.id === `view-${view}`));
  document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.view === view));
  const labels = { overview:"Overview", budget:"Budget", materials:"Materials", tasks:"Tasks", measurements:"Measurements" };
  document.getElementById("breadcrumbCurrent").textContent = labels[view];
  const copy = {
    overview:["YOUR PROJECT AT A GLANCE","Good things take a plan.","A clearer view of your home project, from first idea to final detail."],
    budget:["KEEP AN EYE ON COSTS","A budget with fewer surprises.","Compare your estimates with actual project spending."],
    materials:["GET YOUR SUPPLIES IN ORDER","Make a list. Make a plan.","Keep track of the materials and supplies your project may need."],
    tasks:["ONE STEP AT A TIME","Progress starts with a checklist.","Organize the work, set priorities, and keep moving forward."],
    measurements:["KEEP THE DETAILS CLOSE","Measure twice. Plan once.","Record dimensions and useful notes in one convenient place."]
  }[view];
  document.getElementById("pageEyebrow").textContent = copy[0];
  document.getElementById("pageTitle").innerHTML = `${copy[1].replace(/\.$/,"")}<span>.</span>`;
  document.getElementById("pageSubtitle").textContent = copy[2];
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
}

const tutorialSteps = [
  { view:"overview", title:"Welcome to Haven", target:".nav-list", description:"Haven is a home-project organizer. Use the left navigation to move between Overview, Budget, Materials, Tasks, and Measurements. On a phone, tap the ☰ button to open the navigation. The top breadcrumb tells you which page you are viewing.", tip:"The sample Kitchen Refresh project is showing behind this walkthrough. It is only a demonstration and will be cleared when you finish or skip." },
  { view:"overview", title:"Understand the Overview", target:"#view-overview .stats-grid", description:"These four cards give you a quick update on your project: the budget you planned, the money you've entered as spent, what's left in your budget, and how many tasks you've finished. The sections below give you more detail.", tip:"When you add or update expenses and tasks, these numbers update automatically. Use the links on the cards to open the full Budget or Tasks section." },
  { view:"overview", title:"Use your setup checklist", target:"#gettingStartedPanel", description:"This checklist helps you get your project started. Choose a project name, set a budget, and add your first expense, material, and task. Select any checklist item to jump to the section where you can do it. Completed steps are checked off for you.", tip:"You can use Haven in any order. The checklist is only a guide, and it stays on your Overview as a reminder." },
  { view:"overview", title:"Track your project milestones", target:"#milestonesPanel", description:"The Project Progress panel divides a home project into five broad stages, from planning through completion. Check a stage when you reach it. Haven saves your selections and updates the progress bar. You can change a checkmark whenever your plans change.", tip:"Milestones are general planning reminders. They don't confirm that work meets building codes or professional requirements." },
  { view:"overview", title:"See where your spending goes", target:"#spendingBreakdownPanel", description:"Spending by category groups the actual costs you've entered in Budget, such as materials, labor, or equipment. Each bar shows how much you've recorded in that category. If you haven't entered any actual costs yet, this panel will explain how to get started.", tip:"This chart uses the actual amounts in your expense list. It is a summary of what you've entered, not a bank statement or live account balance." },
  { view:"overview", title:"Change your project name and budget", target:".project-strip", description:"Click the project name field to rename your project. Click the planned budget amount to replace it with your new budget. To increase it, enter a larger number; to decrease it, enter a smaller number. Click or tab away to save. The overview totals refresh to reflect the new budget.", tip:"For example, changing 8,500 to 9,000 increases your planned budget by 500. You do not need to add another budget entry to change the project budget." },
  { view:"overview", title:"Use Quick add", target:"#quickAddBtn", description:"The Quick add button opens a new-entry form based on the page you are on: Overview opens a task form, Budget opens an expense form, Materials opens a material form, Tasks opens a task form, and Measurements opens a measurement form. You can also use the dedicated Add buttons inside each section.", tip:"Quick add creates a new entry. It does not edit an existing expense, material, task, or measurement." },
  { view:"budget", title:"Add an expense", target:"#addExpenseBtn", description:"In Budget, select Add expense. Enter a description, choose a category, enter an estimated cost and an actual cost, and choose whether it has been paid. Select Save item to add it. Estimated cost is what you expect; actual cost is what you have really spent so far.", tip:"You can leave an amount at 0 if you do not know it yet. Use numbers only; Haven formats the amount as money in the tables and totals." },
  { view:"budget", title:"Change, increase, or decrease an expense", target:"#budgetRows", description:"Select the pencil button on an expense row to edit that existing expense. Change the description, category, estimated cost, actual cost, or paid status, then select Save changes. To increase an amount, replace it with a larger number; to reduce it, type a smaller number. For example, change 150 to 175 or 125.", tip:"Editing changes that same expense. It does not create a second expense. Use Add expense only when you have a separate cost to record. The difference and actual-spending totals recalculate after saving." },
  { view:"budget", title:"Search, mark paid, and delete expenses", target:"#view-budget .table-panel", description:"Use Search expenses to find rows by description or category. In an expense form, change Payment status between Paid and Unpaid. Use the × button at the end of a row to delete an expense; Haven asks you to confirm first. The estimated, actual, and difference totals update after changes.", tip:"Deleting is permanent for this browser data unless you have exported a backup. Double-check before confirming." },
  { view:"materials", title:"Add and understand materials", target:"#addMaterialBtn", description:"Select Add material. Enter the item name, room or area, quantity, unit, unit price, and purchase status, then select Save item. Haven calculates each material total as quantity × unit price and adds those totals together in Estimated total.", tip:"Example: 3 boxes at $20 each gives a $60 line total. Changing quantity or unit price changes the calculated total. These are planning estimates, not live store prices." },
  { view:"materials", title:"Edit, search, and remove materials", target:"#view-materials .table-panel", description:"Use the pencil button to edit an existing material. Increase or decrease the quantity or unit price by typing the new number, then save changes. Update status from Needed to Ordered or Purchased. Search materials by item name or room/area. Use × to delete a row after confirming.", tip:"If the unit price changes from $20 to $18, Haven recalculates the line total automatically. Editing an item updates it; Add material creates a separate item." },
  { view:"tasks", title:"Add and organize tasks", target:"#addTaskBtn", description:"Select Add task and enter the task name, room or area, priority, due date, and status. Save the item. Use the status dropdown directly in the task row to move it between Not started, In progress, Waiting, and Complete. The task summary and Overview completion count update automatically.", tip:"Use the filter menu to show all tasks or only tasks with a selected status. Set a due date if you want it included in the upcoming-task list." },
  { view:"tasks", title:"Edit or delete a task", target:"#view-tasks .table-panel", description:"Select the pencil button to change a task's name, area, priority, due date, or status, then save. You can also change status directly from the row dropdown. Use × to delete a task after confirming. If you mark a task Complete, it counts toward your completion progress.", tip:"A task is a to-do item, not an expense. Record its cost separately in Budget if you need to track spending." },
  { view:"measurements", title:"Add and edit measurements", target:"#addMeasurementBtn", description:"Select Add measurement. Enter the room or area and item/wall name, then add any length, width, and height values you know. Choose the unit (ft, in, cm, or m) and add notes if useful. Save the item. Use the pencil button to edit a saved measurement and × to delete it.", tip:"You can change a measurement by replacing its number with a larger or smaller value. Haven stores the dimensions and notes; it does not verify measurements or calculate construction requirements. Confirm dimensions independently before buying or building." },
  { view:"overview", title:"Export and protect your information", target:".app-footer", description:"At the bottom of the page, Export PDF opens a printable project report; choose Save as PDF in your browser's print window. Export backup downloads a JSON copy of your project data. Keep a backup somewhere safe if the information matters to you.", tip:"Your project is saved in this browser on this device. It is not an online account and does not automatically sync to another computer, phone, or browser." },
  { view:"overview", title:"You're ready to start your own project", target:".project-strip", description:"Your changes are saved when you finish editing a project field and click or tab away, when you save an added or edited item, when you change a task status, or when you confirm a deletion. Search and filters only change what is displayed. You can return to any section using the left navigation.", tip:"Select Finish & start fresh to clear the sample project and open your own empty workspace. Skip walkthrough does the same thing at any point in the tour." }
];
let tutorialStepIndex = 0;
function updateTutorialSpotlight() {
  const spotlight = document.getElementById("tutorialSpotlight");
  const overlay = document.getElementById("tutorialOverlay");
  // A delayed resize/scroll callback must never bring the spotlight back
  // after the walkthrough has been closed.
  if (!spotlight || !overlay || !overlay.classList.contains("open")) {
    if (spotlight) spotlight.classList.add("hidden");
    return;
  }
  const step = tutorialSteps[tutorialStepIndex];
  const target = step?.target ? document.querySelector(step.target) : null;
  if (!spotlight || !target || !target.getClientRects().length) {
    if (spotlight) spotlight.classList.add("hidden");
    return;
  }
  const rect = target.getBoundingClientRect();
  const pad = 8;
  spotlight.style.left = `${Math.max(4, rect.left - pad)}px`;
  spotlight.style.top = `${Math.max(4, rect.top - pad)}px`;
  spotlight.style.width = `${Math.max(24, Math.min(window.innerWidth - 8, rect.width + pad * 2))}px`;
  spotlight.style.height = `${Math.max(24, Math.min(window.innerHeight - 8, rect.height + pad * 2))}px`;
  spotlight.classList.remove("hidden");
}
function showTutorialStep() {
  const step = tutorialSteps[tutorialStepIndex];
  setView(step.view);
  document.getElementById("tutorialCount").textContent = `STEP ${tutorialStepIndex + 1} OF ${tutorialSteps.length}`;
  document.getElementById("tutorialProgress").style.width = `${(tutorialStepIndex + 1) / tutorialSteps.length * 100}%`;
  document.getElementById("tutorialTitle").textContent = step.title;
  document.getElementById("tutorialDescription").textContent = step.description;
  document.getElementById("tutorialTip").textContent = step.tip;
  document.getElementById("tutorialBack").disabled = tutorialStepIndex === 0;
  document.getElementById("tutorialNext").textContent = tutorialStepIndex === tutorialSteps.length - 1 ? "Finish & start fresh" : "Next";
  const target = step.target ? document.querySelector(step.target) : null;
  if (target) {
    const rect = target.getBoundingClientRect();
    if (rect.top < 70 || rect.bottom > window.innerHeight - 185) {
      target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    }
  }
  window.setTimeout(updateTutorialSpotlight, 120);
}
function startTutorial() {
  if (!tutorialPending) return;
  document.getElementById("tutorialOverlay").classList.add("open");
  document.getElementById("tutorialOverlay").setAttribute("aria-hidden", "false");
  showTutorialStep();
}
function startReplayTutorial() {
  tutorialMode = "replay";
  tutorialSavedState = JSON.parse(JSON.stringify(state));
  state = sampleState();
  tutorialStepIndex = 0;
  renderAll();
  document.getElementById("tutorialOverlay").classList.add("open");
  document.getElementById("tutorialOverlay").setAttribute("aria-hidden", "false");
  showTutorialStep();
}
function finishTutorial() {
  if (tutorialMode === "replay" && tutorialSavedState) {
    state = tutorialSavedState;
    tutorialSavedState = null;
    tutorialMode = "first";
  } else {
    state = blankState();
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  localStorage.setItem(TUTORIAL_KEY, "true");
  tutorialPending = false;
  document.getElementById("tutorialOverlay").classList.remove("open");
  document.getElementById("tutorialOverlay").setAttribute("aria-hidden", "true");
  const spotlight = document.getElementById("tutorialSpotlight");
  if (spotlight) {
    spotlight.classList.add("hidden");
    // Clear old coordinates so the next replay calculates a fresh position.
    spotlight.style.removeProperty("left");
    spotlight.style.removeProperty("top");
    spotlight.style.removeProperty("width");
    spotlight.style.removeProperty("height");
  }
  setView("overview");
  renderAll();
  showToast("Your fresh project is ready. Your information saves on this device.");
}

function totals() {
  const estimated = state.expenses.reduce((s,x)=>s+Number(x.estimated||0),0);
  const actual = state.expenses.reduce((s,x)=>s+Number(x.actual||0),0);
  const materialTotal = state.materials.reduce((s,x)=>s+Number(x.qty||0)*Number(x.price||0),0);
  const done = state.tasks.filter(x=>x.status==="Complete").length;
  const remaining = Number(state.plannedBudget||0)-actual;
  return {estimated,actual,materialTotal,done,remaining};
}
function renderGettingStarted() {
  const items = [
    { label: "Name your project", done: state.projectName !== "My Home Project", view: "overview", target: "#projectName" },
    { label: "Set your planned budget", done: Number(state.plannedBudget) > 0, view: "overview", target: "#plannedBudget" },
    { label: "Add your first expense", done: state.expenses.length > 0, view: "budget" },
    { label: "Add a material", done: state.materials.length > 0, view: "materials" },
    { label: "Create your first task", done: state.tasks.length > 0, view: "tasks" }
  ];
  const complete = items.filter(item => item.done).length;
  document.getElementById("setupProgressText").textContent = `${complete} of ${items.length} complete`;
  document.getElementById("setupProgressBar").style.width = `${complete / items.length * 100}%`;
  document.getElementById("setupChecklist").innerHTML = items.map((item, index) => `<button class="setup-item ${item.done ? "is-done" : ""}" data-setup-view="${item.view}" ${item.target ? `data-setup-target="${item.target}"` : ""}><span class="setup-check">${item.done ? "✓" : index + 1}</span><span>${item.label}</span><span class="setup-arrow">${item.done ? "Done" : "›"}</span></button>`).join("");
}
function renderMilestones() {
  if (!Array.isArray(state.milestones)) state.milestones = DEFAULT_MILESTONES.map(name => ({ name, complete: false }));
  const done = state.milestones.filter(item => item.complete).length;
  const percent = Math.round(done / state.milestones.length * 100);
  document.getElementById("milestoneProgressText").textContent = `${done} of ${state.milestones.length} stages complete`;
  document.getElementById("milestonePercent").textContent = `${percent}%`;
  document.getElementById("milestoneProgressBar").style.width = `${percent}%`;
  document.getElementById("milestoneList").innerHTML = state.milestones.map((item, index) => `<label class="milestone-item ${item.complete ? "is-done" : ""}"><input type="checkbox" data-milestone-index="${index}" ${item.complete ? "checked" : ""}><span>${esc(item.name)}</span></label>`).join("");
}
function renderSpendingBreakdown() {
  const totalsByCategory = {};
  state.expenses.forEach(item => {
    const category = item.category || "Other";
    totalsByCategory[category] = (totalsByCategory[category] || 0) + Number(item.actual || 0);
  });
  const entries = Object.entries(totalsByCategory).filter(([, amount]) => amount > 0).sort((a,b) => b[1]-a[1]);
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0);
  const container = document.getElementById("spendingBreakdown");
  if (!entries.length) {
    container.innerHTML = `<div class="empty-state compact"><span>$</span><strong>No spending to break down yet</strong><p>Add actual expense amounts in Budget to see category totals here.</p></div>`;
    return;
  }
  container.innerHTML = `<div class="spending-total"><span>Total recorded spending</span><strong>${money(total)}</strong></div>` + entries.map(([category, amount]) => `<div class="spending-row"><div class="spending-row-label"><span>${esc(category)}</span><strong>${money(amount)}</strong></div><div class="spending-track"><span style="width:${Math.max(2, amount / total * 100)}%"></span></div></div>`).join("");
}

function renderAll() {
  document.getElementById("projectName").value = state.projectName;
  document.getElementById("plannedBudget").value = state.plannedBudget;
  document.getElementById("projectDate").textContent = "Your project workspace";
  const t = totals();
  const taskCount = state.tasks.length;
  const pct = taskCount ? Math.round(t.done/taskCount*100) : 0;
  const budgetPct = Number(state.plannedBudget)>0 ? Math.min(100,Math.max(0,t.actual/Number(state.plannedBudget)*100)) : 0;
  document.getElementById("statPlanned").textContent = money(state.plannedBudget);
  document.getElementById("statSpent").textContent = money(t.actual);
  document.getElementById("statRemaining").textContent = money(t.remaining);
  document.getElementById("remainingFoot").textContent = t.remaining < 0 ? "Over your planned budget" : "Available to plan with";
  document.getElementById("statTasks").innerHTML = `${t.done}<span class="stat-small"> / ${taskCount}</span>`;
  document.getElementById("taskProgressBar").style.width = pct+"%";
  document.getElementById("taskProgressText").textContent = `${pct}% of tasks completed`;
  document.getElementById("donutPercent").textContent = Math.round(budgetPct)+"%";
  document.getElementById("budgetDonut").style.background = `conic-gradient(var(--teal) ${budgetPct*3.6}deg,#edf1f2 0deg)`;
  document.getElementById("legendSpent").textContent = money(t.actual);
  document.getElementById("legendRemaining").textContent = money(Math.max(0,t.remaining));
  document.getElementById("budgetProgressLabel").textContent = Math.round(budgetPct)+"% used";
  document.getElementById("budgetProgressBar").style.width = budgetPct+"%";
  document.getElementById("budgetEstimated").textContent = money(t.estimated);
  document.getElementById("budgetActual").textContent = money(t.actual);
  document.getElementById("budgetDifference").textContent = money(t.estimated-t.actual);
  document.getElementById("materialCount").textContent = state.materials.length;
  document.getElementById("materialPurchased").textContent = state.materials.filter(x=>x.status==="Purchased").length;
  document.getElementById("materialTotal").textContent = money(t.materialTotal);
  document.getElementById("taskTotal").textContent = taskCount;
  document.getElementById("taskInProgress").textContent = state.tasks.filter(x=>x.status==="In progress").length;
  document.getElementById("taskDone").textContent = t.done;
  renderBudget(); renderMaterials(); renderTasks(); renderMeasurements(); renderUpcoming(); renderMiniMaterials(); renderGettingStarted(); renderMilestones(); renderSpendingBreakdown();
}
function renderBudget() {
  const q=(document.getElementById("budgetSearch").value||"").toLowerCase();
  const rows=state.expenses.map((x,i)=>({...x,i})).filter(x=>(x.description+" "+x.category).toLowerCase().includes(q));
  document.getElementById("budgetRows").innerHTML=rows.map(x=>`<tr><td><strong>${esc(x.description)}</strong></td><td>${esc(x.category)}</td><td>${money(x.estimated)}</td><td>${money(x.actual)}</td><td>${money(Number(x.estimated||0)-Number(x.actual||0))}</td><td><span class="status-pill ${x.paid?'yes':''}">${x.paid?'Paid':'Unpaid'}</span></td><td><button class="row-action edit-action" data-edit="expenses" data-index="${x.i}" aria-label="Edit expense" title="Edit">✎</button><button class="row-action" data-delete="expenses" data-index="${x.i}" aria-label="Delete expense" title="Delete">×</button></td></tr>`).join("");
  document.getElementById("budgetEmpty").style.display=rows.length?"none":"block";
}
function renderMaterials() {
  const q=(document.getElementById("materialSearch").value||"").toLowerCase();
  const rows=state.materials.map((x,i)=>({...x,i})).filter(x=>(x.name+" "+x.area).toLowerCase().includes(q));
  document.getElementById("materialRows").innerHTML=rows.map(x=>`<tr><td><strong>${esc(x.name)}</strong></td><td>${esc(x.area||"—")}</td><td>${esc(x.qty)} ${esc(x.unit||"")}</td><td>${money(x.price)}</td><td><strong>${money(Number(x.qty||0)*Number(x.price||0))}</strong></td><td><span class="status-pill ${x.status==='Purchased'?'yes':''}">${esc(x.status)}</span></td><td><button class="row-action edit-action" data-edit="materials" data-index="${x.i}" aria-label="Edit material" title="Edit">✎</button><button class="row-action" data-delete="materials" data-index="${x.i}" aria-label="Delete material" title="Delete">×</button></td></tr>`).join("");
  document.getElementById("materialEmpty").style.display=rows.length?"none":"block";
}
function renderTasks() {
  const filter=document.getElementById("taskFilter").value;
  const rows=state.tasks.map((x,i)=>({...x,i})).filter(x=>filter==="all"||x.status===filter);
  document.getElementById("taskRows").innerHTML=rows.map(x=>`<tr><td><strong>${esc(x.name)}</strong></td><td>${esc(x.area||"—")}</td><td><span class="priority ${esc(x.priority)}">${esc(x.priority)}</span></td><td>${x.due?new Date(x.due+"T00:00:00").toLocaleDateString():"—"}</td><td><select class="inline-status" data-status-index="${x.i}" aria-label="Task status"><option ${x.status==="Not started"?"selected":""}>Not started</option><option ${x.status==="In progress"?"selected":""}>In progress</option><option ${x.status==="Waiting"?"selected":""}>Waiting</option><option ${x.status==="Complete"?"selected":""}>Complete</option></select></td><td><button class="row-action edit-action" data-edit="tasks" data-index="${x.i}" aria-label="Edit task" title="Edit">✎</button><button class="row-action" data-delete="tasks" data-index="${x.i}" aria-label="Delete task" title="Delete">×</button></td></tr>`).join("");
  document.getElementById("taskEmpty").style.display=rows.length?"none":"block";
}
function renderMeasurements() {
  document.getElementById("measurementRows").innerHTML=state.measurements.map((x,i)=>`<tr><td><strong>${esc(x.area)}</strong></td><td>${esc(x.item||"—")}</td><td>${esc(x.length||"—")}</td><td>${esc(x.width||"—")}</td><td>${esc(x.height||"—")}</td><td>${esc(x.unit)}</td><td><button class="row-action edit-action" data-edit="measurements" data-index="${i}" aria-label="Edit measurement" title="Edit">✎</button><button class="row-action" data-delete="measurements" data-index="${i}" aria-label="Delete measurement" title="Delete">×</button></td></tr>`).join("");
  document.getElementById("measurementEmpty").style.display=state.measurements.length?"none":"block";
}
function renderUpcoming() {
  const list=[...state.tasks].filter(x=>x.status!=="Complete").sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999")).slice(0,4);
  document.getElementById("upcomingTasks").innerHTML=list.length?list.map(x=>`<div class="upcoming-item"><span class="task-check"></span><div class="upcoming-copy"><strong>${esc(x.name)}</strong><span>${esc(x.due?new Date(x.due+"T00:00:00").toLocaleDateString():"No due date")}</span></div><span class="priority ${esc(x.priority)}">${esc(x.priority)}</span></div>`).join(""):`<div class="empty-state compact"><span>✦</span><strong>${state.tasks.length?"All caught up!":"A fresh start"}</strong><p>${state.tasks.length?"Your open tasks are complete.":"Add a task to see it here."}</p></div>`;
}
function renderMiniMaterials() {
  const list=state.materials.slice(0,4);
  document.getElementById("miniMaterials").innerHTML=list.length?list.map(x=>`<div class="mini-material"><span>${esc(x.name)}</span><strong>${esc(x.status)}</strong></div>`).join(""):`<div class="empty-state compact" style="grid-column:1/-1"><span>◇</span><strong>No materials yet</strong><p>Add supplies as you plan.</p></div>`;
}
const fields={
  expenses:[["description","Description","text","e.g. Interior paint","full"],["category","Category","select",["Materials","Labor","Equipment","Permits & fees","Design","Other"]],["estimated","Estimated cost","number","0"],["actual","Actual cost","number","0"],["paid","Payment status","select",["Unpaid","Paid"]]],
  materials:[["name","Item name","text","e.g. Wall paint","full"],["area","Room / area","text","e.g. Living room"],["qty","Quantity","number","1"],["unit","Unit","select",["each","box","gallon","sq ft","linear ft","bag","other"]],["price","Unit price","number","0"],["status","Purchase status","select",["Needed","Ordered","Purchased"]]],
  tasks:[["name","Task","text","e.g. Prepare the room","full"],["area","Room / area","text","e.g. Kitchen"],["priority","Priority","select",["Low","Medium","High"]],["due","Due date","date",""],["status","Status","select",["Not started","In progress","Waiting","Complete"]]],
  measurements:[["area","Room / area","text","e.g. Bedroom"],["item","Item / wall","text","e.g. North wall"],["length","Length","number",""],["width","Width","number",""],["height","Height","number",""],["unit","Unit","select",["ft","in","cm","m"]],["notes","Notes","textarea","","full"]]
};
const titles={expenses:"Add an expense",materials:"Add a material",tasks:"Add a task",measurements:"Add a measurement"};
function openModal(type, index = null) {
  modalType=type;
  editingIndex=index;
  const isEditing=index!==null;
  const existing=isEditing?state[type][index]:{};
  document.getElementById("modalTitle").textContent=isEditing?`Edit ${titles[type].replace(/^Add an? /, "")}`:titles[type];
  document.getElementById("formFields").innerHTML=fields[type].map(([name,label,kind,placeholder,span])=>{
    const value=existing[name] ?? (name==="paid"?false:"");
    let control="";
    if(kind==="select") {
      const selected = name==="paid" ? (value?"Paid":"Unpaid") : value;
      control=`<select name="${name}" required>${placeholder.map(v=>`<option ${String(selected)===String(v)?"selected":""}>${v}</option>`).join("")}</select>`;
    } else if(kind==="textarea") control=`<textarea name="${name}" placeholder="${placeholder}">${esc(value)}</textarea>`;
    else control=`<input name="${name}" type="${kind}" ${kind==="number"?'min="0" step="0.01"':''} placeholder="${placeholder}" value="${esc(value)}" ${["description","name","area"].includes(name)?"required":""}>`;
    return `<div class="field ${span==="full"?"full":""}"><label>${label.toUpperCase()}</label>${control}</div>`;
  }).join("");
  document.querySelector("#entryForm [type=submit]").textContent=isEditing?"Save changes":"Save item";
  document.getElementById("modalBackdrop").classList.add("open");
  document.getElementById("modalBackdrop").setAttribute("aria-hidden","false");
  document.querySelector("#formFields input, #formFields select, #formFields textarea")?.focus();
}
function closeModal(){document.getElementById("modalBackdrop").classList.remove("open");document.getElementById("modalBackdrop").setAttribute("aria-hidden","true");editingIndex=null}
function addEntry(event) {
  event.preventDefault();
  const data=Object.fromEntries(new FormData(event.target).entries());
  if(modalType==="expenses"){data.estimated=Number(data.estimated||0);data.actual=Number(data.actual||0);data.paid=data.paid==="Paid"}
  if(modalType==="materials"){data.qty=Number(data.qty||0);data.price=Number(data.price||0)}
  if(modalType==="measurements"){["length","width","height"].forEach(k=>data[k]=data[k]===""?"":Number(data[k]))}
  const wasEditing=editingIndex!==null;
  if(wasEditing){state[modalType][editingIndex]=data;}
  else {state[modalType].push(data);}
  saveState(); closeModal(); event.target.reset(); showToast(wasEditing?"Changes saved.":"Saved to your project.");
}

function reportEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
function exportProjectPdf() {
  const t = totals();
  const created = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const section = (title, description, headers, rows) => `
    <section class="report-section">
      <h2>${title}</h2><p class="muted">${description}</p>
      ${rows.length ? `<table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="empty">No entries recorded.</p>`}
    </section>`;
  const expenseRows = state.expenses.map(x => [
    reportEscape(x.description), reportEscape(x.category), money(x.estimated), money(x.actual),
    money(Number(x.estimated||0)-Number(x.actual||0)), x.paid ? "Paid" : "Unpaid"
  ]);
  const materialRows = state.materials.map(x => [
    reportEscape(x.name), reportEscape(x.area || "—"), `${reportEscape(x.qty)} ${reportEscape(x.unit||"")}`,
    money(x.price), money(Number(x.qty||0)*Number(x.price||0)), reportEscape(x.status)
  ]);
  const taskRows = state.tasks.map(x => [
    reportEscape(x.name), reportEscape(x.area || "—"), reportEscape(x.priority),
    x.due ? new Date(x.due+"T00:00:00").toLocaleDateString() : "—", reportEscape(x.status)
  ]);
  const measurementRows = state.measurements.map(x => [
    reportEscape(x.area), reportEscape(x.item || "—"), reportEscape(x.length || "—"),
    reportEscape(x.width || "—"), reportEscape(x.height || "—"), reportEscape(x.unit),
    reportEscape(x.notes || "")
  ]);
  const win = window.open("", "_blank");
  if (!win) { showToast("Please allow pop-ups to create your PDF report."); return; }
  win.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${reportEscape(state.projectName)} - Haven Project Report</title>
    <style>
      *{box-sizing:border-box}body{font:13px Arial,sans-serif;color:#243746;margin:34px auto;max-width:900px;padding:0 28px}
      header{border-bottom:3px solid #238b83;padding-bottom:18px;margin-bottom:22px}
      .brand{font-size:13px;letter-spacing:2px;color:#238b83;font-weight:bold}.brand span{color:#18344d}
      h1{font-size:28px;color:#18344d;margin:12px 0 5px}.muted{color:#71808d;font-size:11px}
      .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:22px 0}
      .metric{border:1px solid #dfe7e9;border-radius:8px;padding:12px}.metric span{display:block;font-size:9px;color:#71808d;text-transform:uppercase;letter-spacing:1px}
      .metric strong{display:block;font-size:17px;color:#18344d;margin-top:7px}
      h2{font-size:16px;color:#18344d;margin:24px 0 4px}.report-section{break-inside:avoid}
      table{width:100%;border-collapse:collapse;margin-top:10px;font-size:10px}
      th{text-align:left;background:#edf5f2;color:#315264;padding:8px;border-bottom:1px solid #dce6e7}
      td{padding:8px;border-bottom:1px solid #e7edef;vertical-align:top}
      .empty{color:#8b989f;font-style:italic;font-size:11px}.foot{margin-top:30px;padding-top:12px;border-top:1px solid #dfe7e9;color:#829098;font-size:9px}
      @media print{body{margin:0 auto;padding:0 12px}.report-section{break-inside:avoid}header,.metric,table{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
    </style></head><body>
    <header><div class="brand">HAVEN <span>· HOME PROJECT PLANNER</span></div><h1>${reportEscape(state.projectName)}</h1><div class="muted">Project report generated ${created}</div></header>
    <div class="summary">
      <div class="metric"><span>Planned budget</span><strong>${money(state.plannedBudget)}</strong></div>
      <div class="metric"><span>Estimated expenses</span><strong>${money(t.estimated)}</strong></div>
      <div class="metric"><span>Actual spending</span><strong>${money(t.actual)}</strong></div>
      <div class="metric"><span>Budget remaining</span><strong>${money(t.remaining)}</strong></div>
    </div>
    ${section("Budget", "Estimated and actual expenses recorded for this project.", ["Description","Category","Estimated","Actual","Difference","Payment"], expenseRows)}
    ${section("Materials & supplies", "Items, quantities, and estimated purchase costs.", ["Item","Room / area","Quantity","Unit price","Total","Status"], materialRows)}
    ${section("Tasks", "Project steps, priorities, due dates, and current status.", ["Task","Room / area","Priority","Due date","Status"], taskRows)}
    ${section("Measurements & notes", "Dimensions and notes entered in the project measurement log.", ["Room / area","Item","Length","Width","Height","Unit","Notes"], measurementRows)}
    <div class="foot">Project milestones: ${state.milestones.filter(x=>x.complete).length} of ${state.milestones.length} stages marked complete. Haven is an organizational planning tool. Sample data and recorded dimensions should be verified. This report is not architectural, engineering, construction, or financial advice.</div>
    <script>window.addEventListener("load",()=>setTimeout(()=>window.print(),300));</script>
    </body></html>`);
  win.document.close();
  showToast("PDF report opened. Choose Save as PDF in the print window.");
}

document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.goto)));
document.getElementById("projectName").addEventListener("change",e=>{state.projectName=e.target.value.trim()||"My Home Project";saveState();showToast("Project name updated.")});
document.getElementById("plannedBudget").addEventListener("change",e=>{state.plannedBudget=Math.max(0,Number(e.target.value)||0);saveState();showToast("Budget updated.")});
document.getElementById("addExpenseBtn").addEventListener("click",()=>openModal("expenses"));
document.getElementById("addMaterialBtn").addEventListener("click",()=>openModal("materials"));
document.getElementById("addTaskBtn").addEventListener("click",()=>openModal("tasks"));
document.getElementById("addMeasurementBtn").addEventListener("click",()=>openModal("measurements"));
document.getElementById("quickAddBtn").addEventListener("click",()=>openModal(({overview:"tasks",budget:"expenses",materials:"materials",tasks:"tasks",measurements:"measurements"})[currentView]));
document.getElementById("closeModal").addEventListener("click",closeModal);
document.getElementById("cancelModal").addEventListener("click",closeModal);
document.getElementById("modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")closeModal()});
document.getElementById("entryForm").addEventListener("submit",addEntry);
document.getElementById("budgetSearch").addEventListener("input",renderBudget);
document.getElementById("materialSearch").addEventListener("input",renderMaterials);
document.getElementById("taskFilter").addEventListener("change",renderTasks);
document.addEventListener("click",e=>{
  const setup = e.target.closest("[data-setup-view]");
  if (setup) {
    const view = setup.dataset.setupView;
    setView(view);
    if (setup.dataset.setupTarget) document.querySelector(setup.dataset.setupTarget)?.focus();
    else if (view === "budget") openModal("expenses");
    else if (view === "materials") openModal("materials");
    else if (view === "tasks") openModal("tasks");
    return;
  }
});
document.addEventListener("change",e=>{
  if (e.target.matches("[data-milestone-index]")) {
    const index = Number(e.target.dataset.milestoneIndex);
    state.milestones[index].complete = e.target.checked;
    saveState();
    showToast("Project progress updated.");
  }
});

document.addEventListener("click",e=>{
  const edit=e.target.closest("[data-edit]");
  if(edit){openModal(edit.dataset.edit,Number(edit.dataset.index));return;}
  const del=e.target.closest("[data-delete]");
  if(del){const type=del.dataset.delete,index=Number(del.dataset.index);if(confirm("Delete this item?")){state[type].splice(index,1);saveState();showToast("Item deleted.")}}
});
document.addEventListener("change",e=>{
  if(e.target.matches("[data-status-index]")){state.tasks[Number(e.target.dataset.statusIndex)].status=e.target.value;saveState();showToast("Task status updated.")}
});
document.getElementById("mobileMenu").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("tutorialNext").addEventListener("click",()=>{
  if (tutorialStepIndex < tutorialSteps.length - 1) { tutorialStepIndex += 1; showTutorialStep(); }
  else finishTutorial();
});
document.getElementById("tutorialBack").addEventListener("click",()=>{
  if (tutorialStepIndex > 0) { tutorialStepIndex -= 1; showTutorialStep(); }
});
document.getElementById("tutorialSkip").addEventListener("click",finishTutorial);
window.addEventListener("resize", () => { if (document.getElementById("tutorialOverlay")?.classList.contains("open")) updateTutorialSpotlight(); });
window.addEventListener("scroll", () => { if (document.getElementById("tutorialOverlay")?.classList.contains("open")) updateTutorialSpotlight(); }, true);
document.getElementById("replayTutorialBtn").addEventListener("click",startReplayTutorial);
document.getElementById("exportPdf").addEventListener("click",exportProjectPdf);
document.getElementById("exportData").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="haven-project-backup.json";a.click();URL.revokeObjectURL(url);showToast("Backup downloaded.");
});
document.getElementById("todayLabel").textContent=new Intl.DateTimeFormat("en-US",{month:"long",day:"numeric",year:"numeric"}).format(new Date());
renderAll();
startTutorial();
