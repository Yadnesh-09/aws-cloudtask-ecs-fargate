const taskForm = document.getElementById("taskForm");
const taskTitleInput = document.getElementById("taskTitle");
const taskTableBody = document.getElementById("taskTableBody");
const formMessage = document.getElementById("formMessage");
const refreshButton = document.getElementById("refreshButton");
const focusTaskInputButton = document.getElementById("focusTaskInput");

const totalTasks = document.getElementById("totalTasks");
const completedTasks = document.getElementById("completedTasks");
const inProgressTasks = document.getElementById("inProgressTasks");
const pendingTasks = document.getElementById("pendingTasks");

const healthStatus = document.getElementById("healthStatus");
const healthDescription = document.getElementById("healthDescription");
const containerId = document.getElementById("containerId");
const serviceName = document.getElementById("serviceName");
const clusterName = document.getElementById("clusterName");
const regionName = document.getElementById("regionName");
const lastUpdated = document.getElementById("lastUpdated");

const deleteDialog = document.getElementById("deleteDialog");
const confirmDeleteButton = document.getElementById("confirmDeleteButton");

let tasks = [];
let taskPendingDeletion = null;

function setMessage(message, type = "") {
  formMessage.textContent = message;
  formMessage.className = "form-message";

  if (type) {
    formMessage.classList.add(type);
  }
}

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString();
}

function statusLabel(status) {
  const labels = {
    PENDING: "Pending",
    IN_PROGRESS: "In progress",
    COMPLETED: "Completed"
  };

  return labels[status] || "Pending";
}

function updateStatistics() {
  totalTasks.textContent = tasks.length;
  completedTasks.textContent =
    tasks.filter(task => task.status === "COMPLETED").length;
  inProgressTasks.textContent =
    tasks.filter(task => task.status === "IN_PROGRESS").length;
  pendingTasks.textContent =
    tasks.filter(task => task.status === "PENDING").length;
}

function createStatusSelect(task) {
  const select = document.createElement("select");
  select.className = "status-select";
  select.setAttribute("aria-label", `Update status for ${task.title}`);

  [
    ["PENDING", "Pending"],
    ["IN_PROGRESS", "In progress"],
    ["COMPLETED", "Completed"]
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = value === task.status;
    select.appendChild(option);
  });

  select.addEventListener("change", async () => {
    select.disabled = true;

    try {
      await updateTask(task.task_id, {
        status: select.value
      });

      setMessage("Task status updated.", "success");
    } catch (error) {
      select.value = task.status;
      setMessage(error.message, "error");
    } finally {
      select.disabled = false;
    }
  });

  return select;
}

function createDeleteButton(task) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "delete-button";
  button.textContent = "Delete";

  button.addEventListener("click", () => {
    taskPendingDeletion = task;
    deleteDialog.showModal();
  });

  return button;
}

function renderTasks() {
  taskTableBody.replaceChildren();

  if (!tasks.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 4;
    cell.className = "empty-state";
    cell.textContent = "No tasks yet. Add your first cloud task above.";

    row.appendChild(cell);
    taskTableBody.appendChild(row);
    updateStatistics();
    return;
  }

  tasks.forEach(task => {
    const row = document.createElement("tr");

    const titleCell = document.createElement("td");
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;
    titleCell.appendChild(title);

    const statusCell = document.createElement("td");
    statusCell.appendChild(createStatusSelect(task));

    const createdCell = document.createElement("td");
    createdCell.textContent = formatDate(task.created_at);

    const actionsCell = document.createElement("td");
    actionsCell.appendChild(createDeleteButton(task));

    row.append(titleCell, statusCell, createdCell, actionsCell);
    taskTableBody.appendChild(row);
  });

  updateStatistics();
}

async function readJson(response) {
  const text = await response.text();

  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

async function loadTasks() {
  refreshButton.disabled = true;
  refreshButton.textContent = "Refreshing...";

  try {
    const response = await fetch("/api/tasks", {
      headers: {
        Accept: "application/json"
      },
      cache: "no-store"
    });

    const data = await readJson(response);

    if (!response.ok) {
      throw new Error(data.message || "Could not load tasks.");
    }

    tasks = Array.isArray(data.tasks) ? data.tasks : [];
    renderTasks();
  } catch (error) {
    taskTableBody.innerHTML = `
      <tr>
        <td colspan="4" class="empty-state">
          ${escapeHtml(error.message)}
        </td>
      </tr>
    `;
    setMessage(error.message, "error");
  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = "Refresh";
  }
}

async function createTask(title) {
  const response = await fetch("/api/tasks", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({
      title,
      status: "PENDING"
    })
  });

  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(data.message || "Could not create task.");
  }

  tasks.unshift(data.task);
  renderTasks();
}

async function updateTask(taskId, payload) {
  const response = await fetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify(payload)
  });

  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(data.message || "Could not update task.");
  }

  const index = tasks.findIndex(task => task.task_id === taskId);

  if (index >= 0) {
    tasks[index] = data.task;
  }

  renderTasks();
}

async function deleteTask(taskId) {
  const response = await fetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: "DELETE",
    headers: {
      Accept: "application/json"
    }
  });

  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(data.message || "Could not delete task.");
  }

  tasks = tasks.filter(task => task.task_id !== taskId);
  renderTasks();
}

async function loadRuntimeInfo() {
  try {
    const [healthResponse, infoResponse] = await Promise.all([
      fetch("/health", { cache: "no-store" }),
      fetch("/api/info", { cache: "no-store" })
    ]);

    const health = await readJson(healthResponse);
    const info = await readJson(infoResponse);

    if (!healthResponse.ok || !infoResponse.ok) {
      throw new Error("Runtime information is unavailable.");
    }

    healthStatus.textContent = "Healthy";
    healthDescription.textContent = "All container health checks are passing.";

    containerId.textContent = info.container_id || "Not available";
    serviceName.textContent = info.service || "Not available";
    clusterName.textContent = info.cluster || "Not available";
    regionName.textContent = info.region || "Not available";
    lastUpdated.textContent = formatDate(info.timestamp);
  } catch (error) {
    healthStatus.textContent = "Unavailable";
    healthDescription.textContent = error.message;
  }
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

taskForm.addEventListener("submit", async event => {
  event.preventDefault();

  const title = taskTitleInput.value.trim();

  if (!title) {
    setMessage("Enter a task title.", "error");
    taskTitleInput.focus();
    return;
  }

  const submitButton = taskForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  submitButton.textContent = "Adding...";

  try {
    await createTask(title);
    taskForm.reset();
    setMessage("Task added successfully.", "success");
    taskTitleInput.focus();
  } catch (error) {
    setMessage(error.message, "error");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Add task";
  }
});

refreshButton.addEventListener("click", () => {
  loadTasks();
  loadRuntimeInfo();
});

focusTaskInputButton.addEventListener("click", () => {
  document.getElementById("tasks").scrollIntoView({
    behavior: "smooth"
  });
  window.setTimeout(() => taskTitleInput.focus(), 500);
});

confirmDeleteButton.addEventListener("click", async event => {
  event.preventDefault();

  if (!taskPendingDeletion) {
    deleteDialog.close();
    return;
  }

  confirmDeleteButton.disabled = true;
  confirmDeleteButton.textContent = "Deleting...";

  try {
    await deleteTask(taskPendingDeletion.task_id);
    deleteDialog.close();
    setMessage("Task deleted successfully.", "success");
  } catch (error) {
    setMessage(error.message, "error");
  } finally {
    confirmDeleteButton.disabled = false;
    confirmDeleteButton.textContent = "Delete";
    taskPendingDeletion = null;
  }
});

deleteDialog.addEventListener("close", () => {
  if (deleteDialog.returnValue === "cancel") {
    taskPendingDeletion = null;
  }
});

loadTasks();
loadRuntimeInfo();

window.setInterval(loadRuntimeInfo, 30000);
