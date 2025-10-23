// --- Global Variables ---
let desktop, dock, windowTemplate, notepadIcon, folderIcon
let runningAppsContainer, currentTimeSpan, messageBox, messageText, closeMessageBoxBtn
let loginScreen, loginPassword, loginButton, loginTime, osContainer

// --- OS State Variables ---
let openWindows = []
let zIndexCounter = 100
let isDragging = false
let isResizing = false
let currentDragWindow = null
let currentResizeWindow = null
let dragOffsetX, dragOffsetY
let resizeStartX, resizeStartY, resizeStartWidth, resizeStartHeight
let lastWindowX = 100
let lastWindowY = 80
const CASCADE_OFFSET = 30

// --- Application Data ---
const appData = {
  notepad: {
    content: localStorage.getItem("notepadContent") || "Bem-vindo ao Bloco de Notas!\n\nDigite aqui suas anotações.",
    windowId: null,
  },
  folder: {
    items: [
      { name: "Documento1.txt", icon: "https://placehold.co/30x30/CCCCFF/000000?text=DOC" },
      { name: "Imagem.jpg", icon: "https://placehold.co/30x30/FFCC99/000000?text=IMG" },
      { name: "Planilha.xls", icon: "https://placehold.co/30x30/CCFFCC/000000?text=XLS" },
    ],
    windowId: null,
  },
  safari: {
    windowId: null,
  },
  calculator: {
    windowId: null,
  },
  terminal: {
    windowId: null,
  },
  preferences: {
    windowId: null,
  },
  about: {
    windowId: null,
  },
  appstore: {
    windowId: null,
  },
  calendar: {
    windowId: null,
  },
  games: {
    windowId: null,
    currentGame: null,
  },
}

// --- Helper Functions ---
function showMessage(message) {
  if (!messageText || !messageBox) return
  messageText.textContent = message
  messageBox.style.display = "flex"
}

function hideMessage() {
  if (messageBox) messageBox.style.display = "none"
}

function updateCurrentTime() {
  if (!currentTimeSpan) return
  const now = new Date()
  const hours = now.getHours().toString().padStart(2, "0")
  const minutes = now.getMinutes().toString().padStart(2, "0")
  currentTimeSpan.textContent = `${hours}:${minutes}`
}

function updateLoginTime() {
  if (!loginTime) return
  const now = new Date()
  const hours = now.getHours().toString().padStart(2, "0")
  const minutes = now.getMinutes().toString().padStart(2, "0")
  loginTime.textContent = `${hours}:${minutes}`
}

function createWindow(id, title, type, contentHtml) {
  if (!desktop || !windowTemplate) return null

  console.log(`Criando janela: ${title} (${id})`)
  const newWindow = windowTemplate.content.cloneNode(true).firstElementChild
  newWindow.id = id
  newWindow.style.display = "flex"

  newWindow.style.left = `${lastWindowX}px`
  newWindow.style.top = `${lastWindowY}px`

  // Update position for next window
  lastWindowX += CASCADE_OFFSET
  lastWindowY += CASCADE_OFFSET

  // Reset if windows go off screen
  if (lastWindowX > window.innerWidth - 400 || lastWindowY > window.innerHeight - 300) {
    lastWindowX = 100
    lastWindowY = 80
  }

  newWindow.style.zIndex = ++zIndexCounter
  newWindow.dataset.type = type

  const titleElement = newWindow.querySelector(".window-title")
  if (titleElement) titleElement.textContent = title

  const windowContent = newWindow.querySelector(".window-content")
  if (windowContent) windowContent.innerHTML = contentHtml

  desktop.appendChild(newWindow)
  openWindows.push(newWindow)

  const closeBtn = newWindow.querySelector(".close-btn")
  const minimizeBtn = newWindow.querySelector(".minimize-btn")
  const maximizeBtn = newWindow.querySelector(".maximize-btn")
  const titleBar = newWindow.querySelector(".window-title-bar")
  const resizeHandle = newWindow.querySelector(".resize-handle")

  if (closeBtn) closeBtn.addEventListener("click", () => closeWindow(newWindow))
  if (minimizeBtn) minimizeBtn.addEventListener("click", () => minimizeWindow(newWindow))
  if (maximizeBtn) maximizeBtn.addEventListener("click", () => maximizeWindow(newWindow))

  newWindow.addEventListener("mousedown", (e) => {
    if (e.target === newWindow || e.target === windowContent) {
      bringWindowToFront(newWindow)
    }
  })

  if (titleBar) {
    titleBar.addEventListener("mousedown", startDragging)
  }

  if (resizeHandle) {
    resizeHandle.addEventListener("mousedown", startResizing)
  }

  addAppToTaskbar(id, title, type)
  return newWindow
}

function bringWindowToFront(windowEl) {
  if (!windowEl) return
  windowEl.style.zIndex = ++zIndexCounter

  const windowId = windowEl.id
  const type = windowEl.dataset.type

  // Check if it's a static dock item
  const staticDockItems = ["safari", "terminal", "preferences"]
  if (staticDockItems.includes(type)) {
    // Remove active from all dock items
    document.querySelectorAll(".dock-item").forEach((item) => {
      item.classList.remove("active")
    })
    // Add active to the static dock item
    const staticDockItem = document.getElementById(`${type}-dock`)
    if (staticDockItem) {
      staticDockItem.classList.add("active")
    }
  } else {
    // Handle dynamic apps
    if (!runningAppsContainer) return
    const appIcon = runningAppsContainer.querySelector(`[data-window-id="${windowId}"]`)
    if (appIcon) {
      runningAppsContainer.querySelectorAll(".running-app-icon").forEach((icon) => {
        icon.classList.remove("active")
      })
      appIcon.classList.add("active")
    }
  }
}

function closeWindow(windowEl) {
  if (!windowEl || !windowEl.parentNode) return

  try {
    const gameContainer = windowEl.querySelector("#game-container")
    if (gameContainer && gameContainer.snakeCleanup) {
      gameContainer.snakeCleanup()
      delete gameContainer.snakeCleanup
    }

    desktop.removeChild(windowEl)
    openWindows = openWindows.filter((w) => w !== windowEl)
    removeAppFromTaskbar(windowEl.id)

    const type = windowEl.dataset.type
    if (appData[type]) {
      appData[type].windowId = null
    }
  } catch (e) {
    console.error("Erro ao fechar janela:", e)
  }
}

function minimizeWindow(windowEl) {
  if (!windowEl) return

  windowEl.style.display = "none"
  if (!runningAppsContainer) return

  const windowId = windowEl.id
  const type = windowEl.dataset.type

  const staticDockItems = ["safari", "terminal", "preferences"]
  if (staticDockItems.includes(type)) {
    const staticDockItem = document.getElementById(`${type}-dock`)
    if (staticDockItem) {
      staticDockItem.classList.add("minimized")
    }
  } else {
    // Handle dynamic apps
    const appIcon = runningAppsContainer.querySelector(`[data-window-id="${windowId}"]`)
    if (appIcon) {
      appIcon.classList.remove("active")
      appIcon.classList.add("minimized")
    }
  }
}

function maximizeWindow(windowEl) {
  if (!windowEl) return

  if (windowEl.style.width === "100%" && windowEl.style.height === "calc(100% - 40px)") {
    windowEl.style.width = "50%"
    windowEl.style.height = "50%"
    windowEl.style.left = "25%"
    windowEl.style.top = "25%"
  } else {
    windowEl.style.width = "100%"
    windowEl.style.height = "calc(100% - 40px)"
    windowEl.style.left = "0"
    windowEl.style.top = "0"
  }
  bringWindowToFront(windowEl)
}

function startDragging(e) {
  if (e.button !== 0) return // Only left mouse button

  isDragging = true
  currentDragWindow = e.target.closest(".window")
  if (!currentDragWindow) return

  const rect = currentDragWindow.getBoundingClientRect()
  dragOffsetX = e.clientX - rect.left
  dragOffsetY = e.clientY - rect.top

  bringWindowToFront(currentDragWindow)
  e.preventDefault()
}

function startResizing(e) {
  if (e.button !== 0) return // Only left mouse button

  isResizing = true
  currentResizeWindow = e.target.closest(".window")
  if (!currentResizeWindow) return

  resizeStartX = e.clientX
  resizeStartY = e.clientY
  resizeStartWidth = currentResizeWindow.offsetWidth
  resizeStartHeight = currentResizeWindow.offsetHeight

  bringWindowToFront(currentResizeWindow)
  e.preventDefault()
}

function handleMouseMove(e) {
  if (isDragging && currentDragWindow) {
    const newX = e.clientX - dragOffsetX
    const newY = e.clientY - dragOffsetY

    // Keep window within bounds
    const maxX = window.innerWidth - currentDragWindow.offsetWidth
    const maxY = window.innerHeight - 40 // 40px for taskbar

    currentDragWindow.style.left = `${Math.max(0, Math.min(newX, maxX))}px`
    currentDragWindow.style.top = `${Math.max(0, Math.min(newY, maxY))}px`
  }

  if (isResizing && currentResizeWindow) {
    const dx = e.clientX - resizeStartX
    const dy = e.clientY - resizeStartY

    currentResizeWindow.style.width = `${Math.max(250, resizeStartWidth + dx)}px`
    currentResizeWindow.style.height = `${Math.max(150, resizeStartHeight + dy)}px`
  }
}

function handleMouseUp() {
  isDragging = false
  isResizing = false
  currentDragWindow = null
  currentResizeWindow = null
}

function addAppToTaskbar(windowId, title, type) {
  if (!runningAppsContainer) return

  const staticDockItems = ["safari", "terminal", "preferences"]
  const isStaticDockItem = staticDockItems.includes(type)

  if (isStaticDockItem) {
    const staticDockItem = document.getElementById(`${type}-dock`)
    if (staticDockItem) {
      staticDockItem.classList.add("active")
      staticDockItem.classList.remove("minimized")
      staticDockItem.dataset.windowId = windowId
    }
    return
  }

  const existingIcon = runningAppsContainer.querySelector(`[data-app-type="${type}"]`)
  if (existingIcon) {
    existingIcon.dataset.windowId = windowId
    existingIcon.classList.add("active")
    existingIcon.classList.remove("minimized")
    return
  }

  const appIcon = document.createElement("div")
  appIcon.classList.add("running-app-icon", "dock-item")
  appIcon.dataset.windowId = windowId
  appIcon.dataset.appType = type

  let iconHtml = ""

  switch (type) {
    case "notepad":
      iconHtml = `
        <div class="icon-image" style="background: linear-gradient(135deg, #FFD60A 0%, #FFA500 100%); font-size: 28px; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">📝</div>
      `
      break
    case "folder":
      iconHtml = `
        <div class="icon-image" style="background: linear-gradient(135deg, #5AC8FA 0%, #007AFF 100%); font-size: 28px; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">📁</div>
      `
      break
    case "calculator":
      iconHtml = `
        <div class="icon-image" style="background: linear-gradient(135deg, #FF9500 0%, #FF6B00 100%); font-size: 24px; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.3); font-weight: bold; color: white;">123</div>
      `
      break
    case "about":
      iconHtml = `
        <div class="icon-image" style="background: linear-gradient(135deg, #007AFF 0%, #0055CC 100%); font-size: 28px; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">🍎</div>
      `
      break
    case "calendar":
      iconHtml = `
        <div class="icon-image" style="background: linear-gradient(135deg, #FFFFFF 0%, #F5F5F5 100%); font-size: 28px; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">📅</div>
      `
      break
    case "games":
      iconHtml = `
        <div class="icon-image" style="background: linear-gradient(135deg, #FF2D55 0%, #FF375F 100%); font-size: 28px; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">🎮</div>
      `
      break
    default:
      iconHtml = `
        <div class="icon-image" style="background: linear-gradient(135deg, #007AFF 0%, #0055CC 100%); font-size: 28px; display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">📱</div>
      `
  }

  appIcon.innerHTML = `
    ${iconHtml}
    <span class="dock-label">${title}</span>
  `
  runningAppsContainer.appendChild(appIcon)

  appIcon.addEventListener("click", (e) => {
    e.stopPropagation()
    const windowEl = document.getElementById(windowId)
    if (windowEl) {
      if (windowEl.style.display === "none") {
        windowEl.style.display = "flex"
        appIcon.classList.remove("minimized")
        bringWindowToFront(windowEl)
      } else if (windowEl.style.display === "flex") {
        minimizeWindow(windowEl)
      }
    }
  })

  appIcon.classList.add("active")
}

function removeAppFromTaskbar(windowId) {
  if (!runningAppsContainer) return

  const staticDockItem = document.querySelector(`[data-window-id="${windowId}"]`)
  if (
    staticDockItem &&
    (staticDockItem.id === "safari-dock" ||
      staticDockItem.id === "terminal-dock" ||
      staticDockItem.id === "preferences-dock")
  ) {
    // Just remove the active state and window ID from static items
    staticDockItem.classList.remove("active")
    delete staticDockItem.dataset.windowId
    return
  }

  // For dynamic apps, remove the icon completely
  const appIcon = runningAppsContainer.querySelector(`[data-window-id="${windowId}"]`)
  if (appIcon) appIcon.remove()
}

function openNotepad() {
  console.log("Abrindo Bloco de Notas...")
  if (appData.notepad.windowId && document.getElementById(appData.notepad.windowId)) {
    const existingWindow = document.getElementById(appData.notepad.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const notepadWindowId = `notepad-window-${Date.now()}`
  const contentHtml = `
        <div class="notepad-toolbar">
            <button>Arquivo</button>
            <button>Editar</button>
            <button>Formatar</button>
            <button>Exibir</button>
            <button>Ajuda</button>
        </div>
        <textarea class="notepad-textarea">${appData.notepad.content}</textarea>
    `

  const newNotepadWindow = createWindow(notepadWindowId, "Bloco de Notas", "notepad", contentHtml)
  if (!newNotepadWindow) return

  appData.notepad.windowId = notepadWindowId

  const textarea = newNotepadWindow.querySelector(".notepad-textarea")
  if (textarea) {
    textarea.addEventListener("input", (e) => {
      appData.notepad.content = e.target.value
      localStorage.setItem("notepadContent", appData.notepad.content)
    })

    setTimeout(() => {
      textarea.focus()
    }, 100)
  }
}

function openFolder() {
  console.log("Abrindo Meus Documentos...")
  if (appData.folder.windowId && document.getElementById(appData.folder.windowId)) {
    const existingWindow = document.getElementById(appData.folder.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const folderWindowId = `folder-window-${Date.now()}`
  let folderContentHtml = `
        <div class="folder-toolbar">
            <button>Arquivo</button>
            <button>Editar</button>
            <button>Exibir</button>
            <button>Favoritos</button>
            <button>Ferramentas</button>
            <button>Ajuda</button>
        </div>
        <div class="address-bar">
            <span>Endereço: Meus Documentos</span>
        </div>
        <div class="folder-content">
            <div class="folder-view-options">
                <button class="view-option active" data-view="icons">Ícones</button>
                <button class="view-option" data-view="list">Lista</button>
                <button class="view-option" data-view="details">Detalhes</button>
            </div>
            <div class="folder-items">
    `

  appData.folder.items.forEach((item) => {
    folderContentHtml += `
            <div class="folder-item" draggable="true">
                <img src="${item.icon}" alt="${item.name}">
                <span>${item.name}</span>
            </div>
        `
  })

  folderContentHtml += `
            </div>
        </div>
        <div class="status-bar">
            <span>${appData.folder.items.length} objetos</span>
        </div>
    `

  const newFolderWindow = createWindow(folderWindowId, "Meus Documentos", "folder", folderContentHtml)
  if (!newFolderWindow) return

  appData.folder.windowId = folderWindowId

  // Add event listeners for view options
  const viewOptions = newFolderWindow.querySelectorAll(".view-option")
  if (viewOptions) {
    viewOptions.forEach((option) => {
      option.addEventListener("click", (e) => {
        const itemsContainer = newFolderWindow.querySelector(".folder-items")
        if (!itemsContainer) return

        const view = e.target.dataset.view
        newFolderWindow.querySelectorAll(".view-option").forEach((btn) => {
          btn.classList.remove("active")
        })
        e.target.classList.add("active")
        itemsContainer.className = "folder-items"
        itemsContainer.classList.add(`view-${view}`)
      })
    })
  }
}

function openSafari() {
  console.log("Abrindo Safari...")
  if (appData.safari.windowId && document.getElementById(appData.safari.windowId)) {
    const existingWindow = document.getElementById(appData.safari.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const safariWindowId = `safari-window-${Date.now()}`
  const contentHtml = `
    <div class="browser-toolbar">
      <div class="browser-nav-buttons">
        <button class="browser-nav-btn" id="safari-back" disabled>←</button>
        <button class="browser-nav-btn" id="safari-forward" disabled>→</button>
        <button class="browser-nav-btn" id="safari-reload">↻</button>
      </div>
      <input type="text" class="browser-address-bar" id="safari-address" placeholder="Digite uma URL ou pesquise">
    </div>
    <iframe class="browser-iframe" id="safari-iframe" sandbox="allow-same-origin allow-scripts allow-popups allow-forms" src="about:blank"></iframe>
  `
  const safariWindow = createWindow(safariWindowId, "Safari", "safari", contentHtml)
  if (safariWindow) {
    appData.safari.windowId = safariWindowId
    setupSafari(safariWindow)
  }
}

function setupSafari(safariWindow) {
  const addressBar = safariWindow.querySelector("#safari-address")
  const iframe = safariWindow.querySelector("#safari-iframe")
  const backBtn = safariWindow.querySelector("#safari-back")
  const forwardBtn = safariWindow.querySelector("#safari-forward")
  const reloadBtn = safariWindow.querySelector("#safari-reload")

  let history = []
  let currentIndex = -1

  const defaultPage = `
    <html>
      <head>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100vh;
            margin: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            text-align: center;
            padding: 20px;
          }
          h1 { font-size: 48px; margin-bottom: 16px; }
          p { font-size: 18px; margin-bottom: 32px; opacity: 0.9; }
          .suggestions {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 16px;
            max-width: 800px;
            width: 100%;
          }
          .suggestion {
            background: rgba(255, 255, 255, 0.2);
            backdrop-filter: blur(10px);
            padding: 20px;
            border-radius: 12px;
            cursor: pointer;
            transition: all 0.3s;
            text-decoration: none;
            color: white;
          }
          .suggestion:hover {
            background: rgba(255, 255, 255, 0.3);
            transform: translateY(-4px);
          }
          .suggestion h3 { margin: 0 0 8px 0; font-size: 20px; }
          .suggestion p { margin: 0; font-size: 14px; opacity: 0.8; }
        </style>
      </head>
      <body>
        <h1>🧭 Bem-vindo ao Safari</h1>
        <p>Digite uma URL na barra de endereço para começar a navegar</p>
        <div class="suggestions">
          <a href="https://www.google.com" class="suggestion">
            <h3>🔍 Google</h3>
            <p>Pesquisar na web</p>
          </a>
          <a href="https://www.wikipedia.org" class="suggestion">
            <h3>📚 Wikipedia</h3>
            <p>Enciclopédia livre</p>
          </a>
          <a href="https://www.github.com" class="suggestion">
            <h3>💻 GitHub</h3>
            <p>Código e colaboração</p>
          </a>
          <a href="https://www.youtube.com" class="suggestion">
            <h3>🎥 YouTube</h3>
            <p>Vídeos e entretenimento</p>
          </a>
        </div>
      </body>
    </html>
  `

  iframe.srcdoc = defaultPage

  function updateButtons() {
    backBtn.disabled = currentIndex <= 0
    forwardBtn.disabled = currentIndex >= history.length - 1
  }

  function navigateTo(url) {
    if (!url) return

    // Add https:// if no protocol specified
    if (!url.startsWith("http://") && !url.startsWith("https://") && !url.startsWith("about:")) {
      url = "https://" + url
    }

    try {
      // Remove forward history if navigating from middle of history
      if (currentIndex < history.length - 1) {
        history = history.slice(0, currentIndex + 1)
      }

      history.push(url)
      currentIndex++

      iframe.src = url
      addressBar.value = url
      updateButtons()
    } catch (e) {
      console.error("Erro ao navegar:", e)
    }
  }

  addressBar.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const url = addressBar.value.trim()
      if (url) {
        navigateTo(url)
      }
    }
  })

  backBtn.addEventListener("click", () => {
    if (currentIndex > 0) {
      currentIndex--
      const url = history[currentIndex]
      iframe.src = url
      addressBar.value = url
      updateButtons()
    }
  })

  forwardBtn.addEventListener("click", () => {
    if (currentIndex < history.length - 1) {
      currentIndex++
      const url = history[currentIndex]
      iframe.src = url
      addressBar.value = url
      updateButtons()
    }
  })

  reloadBtn.addEventListener("click", () => {
    if (currentIndex >= 0 && history[currentIndex]) {
      iframe.src = history[currentIndex]
    } else {
      iframe.srcdoc = defaultPage
    }
  })

  // Update address bar when iframe loads
  iframe.addEventListener("load", () => {
    try {
      if (iframe.contentWindow && iframe.contentWindow.location.href !== "about:blank") {
        addressBar.value = iframe.contentWindow.location.href
      }
    } catch (e) {
      // Cross-origin restriction, can't access iframe location
    }
  })
}

function openCalculator() {
  console.log("Abrindo Calculadora...")
  if (appData.calculator.windowId && document.getElementById(appData.calculator.windowId)) {
    const existingWindow = document.getElementById(appData.calculator.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const calcWindowId = `calculator-window-${Date.now()}`
  const contentHtml = `
    <div class="calculator-display" id="calc-display">0</div>
    <div class="calculator-buttons">
      <button class="calc-btn function">C</button>
      <button class="calc-btn function">±</button>
      <button class="calc-btn function">%</button>
      <button class="calc-btn operator">÷</button>
      <button class="calc-btn">7</button>
      <button class="calc-btn">8</button>
      <button class="calc-btn">9</button>
      <button class="calc-btn operator">×</button>
      <button class="calc-btn">4</button>
      <button class="calc-btn">5</button>
      <button class="calc-btn">6</button>
      <button class="calc-btn operator">−</button>
      <button class="calc-btn">1</button>
      <button class="calc-btn">2</button>
      <button class="calc-btn">3</button>
      <button class="calc-btn operator">+</button>
      <button class="calc-btn zero">0</button>
      <button class="calc-btn">.</button>
      <button class="calc-btn operator">=</button>
    </div>
  `
  const calcWindow = createWindow(calcWindowId, "Calculadora", "calculator", contentHtml)
  if (calcWindow) {
    calcWindow.style.width = "320px"
    calcWindow.style.height = "480px"
    appData.calculator.windowId = calcWindowId
    setupCalculator(calcWindow)
  }
}

function setupCalculator(calcWindow) {
  const display = calcWindow.querySelector("#calc-display")
  const buttons = calcWindow.querySelectorAll(".calc-btn")
  let currentValue = "0"
  let previousValue = ""
  let operation = ""
  let shouldResetDisplay = false

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.textContent

      if (value === "C") {
        currentValue = "0"
        previousValue = ""
        operation = ""
        display.textContent = currentValue
      } else if (value === "±") {
        currentValue = String(Number.parseFloat(currentValue) * -1)
        display.textContent = currentValue
      } else if (value === "%") {
        currentValue = String(Number.parseFloat(currentValue) / 100)
        display.textContent = currentValue
      } else if (["+", "−", "×", "÷"].includes(value)) {
        previousValue = currentValue
        operation = value
        shouldResetDisplay = true
      } else if (value === "=") {
        if (operation && previousValue) {
          const prev = Number.parseFloat(previousValue)
          const curr = Number.parseFloat(currentValue)
          let result = 0

          switch (operation) {
            case "+":
              result = prev + curr
              break
            case "−":
              result = prev - curr
              break
            case "×":
              result = prev * curr
              break
            case "÷":
              result = prev / curr
              break
          }

          currentValue = String(result)
          display.textContent = currentValue
          operation = ""
          previousValue = ""
        }
      } else {
        if (shouldResetDisplay || currentValue === "0") {
          currentValue = value
          shouldResetDisplay = false
        } else {
          currentValue += value
        }
        display.textContent = currentValue
      }
    })
  })
}

function openTerminal() {
  console.log("Abrindo Terminal...")
  if (appData.terminal.windowId && document.getElementById(appData.terminal.windowId)) {
    const existingWindow = document.getElementById(appData.terminal.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const terminalWindowId = `terminal-window-${Date.now()}`
  const contentHtml = `
    <div class="terminal-content" id="terminal-content">
      <div class="terminal-line"><span class="terminal-prompt">user@macOS ~ %</span> Bem-vindo ao Terminal</div>
      <div class="terminal-line"><span class="terminal-prompt">user@macOS ~ %</span> Digite 'help' para ver os comandos disponíveis</div>
      <div class="terminal-input-line">
        <span class="terminal-prompt">user@macOS ~ %</span>
        <input type="text" class="terminal-input" id="terminal-input" autocomplete="off">
      </div>
    </div>
  `
  const terminalWindow = createWindow(terminalWindowId, "Terminal", "terminal", contentHtml)
  if (terminalWindow) {
    appData.terminal.windowId = terminalWindowId
    setupTerminal(terminalWindow)
  }
}

function setupTerminal(terminalWindow) {
  const terminalContent = terminalWindow.querySelector("#terminal-content")
  const terminalInput = terminalWindow.querySelector("#terminal-input")

  terminalInput.focus()

  terminalInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const command = terminalInput.value.trim()
      const inputLine = terminalInput.closest(".terminal-input-line")

      const commandLine = document.createElement("div")
      commandLine.className = "terminal-line"
      commandLine.innerHTML = `<span class="terminal-prompt">user@macOS ~ %</span> ${command}`
      inputLine.before(commandLine)

      const output = processTerminalCommand(command)
      const outputLine = document.createElement("div")
      outputLine.className = "terminal-line"
      outputLine.textContent = output
      inputLine.before(outputLine)

      terminalInput.value = ""
      terminalContent.scrollTop = terminalContent.scrollHeight
    }
  })
}

function openPreferences() {
  console.log("Abrindo Preferências do Sistema...")
  if (appData.preferences.windowId && document.getElementById(appData.preferences.windowId)) {
    const existingWindow = document.getElementById(appData.preferences.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const preferencesWindowId = `preferences-window-${Date.now()}`
  const contentHtml = `
    <div class="preferences-grid">
      <div class="preference-item">
        <div class="preference-icon" style="background: linear-gradient(135deg, #007AFF 0%, #0055CC 100%);">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
            <circle cx="12" cy="12" r="3"/>
            <path d="M12 1v6m0 6v6m9-9h-6m-6 0H3"/>
            <path d="M19.07 4.93l-4.24 4.24m-5.66 0L4.93 4.93m14.14 14.14l-4.24-4.24m-5.66 0l-4.24 4.24"/>
          </svg>
        </div>
        <span class="preference-label">Geral</span>
      </div>
      <div class="preference-item">
        <div class="preference-icon" style="background: linear-gradient(135deg, #5AC8FA 0%, #007AFF 100%);">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
            <rect x="2" y="3" width="20" height="14" rx="2"/>
            <path d="M8 21h8m-4-4v4"/>
          </svg>
        </div>
        <span class="preference-label">Desktop e Dock</span>
      </div>
      <div class="preference-item">
        <div class="preference-icon" style="background: linear-gradient(135deg, #FF9500 0%, #FF6B00 100%);">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
            <rect x="5" y="11" width="14" height="10" rx="2"/>
            <path d="M12 11V7a3 3 0 0 1 6 0v4"/>
          </svg>
        </div>
        <span class="preference-label">Segurança</span>
      </div>
      <div class="preference-item">
        <div class="preference-icon" style="background: linear-gradient(135deg, #34C759 0%, #30D158 100%);">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <path d="M2 12h20"/>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
          </svg>
        </div>
        <span class="preference-label">Rede</span>
      </div>
      <div class="preference-item">
        <div class="preference-icon" style="background: linear-gradient(135deg, #FF3B30 0%, #FF453A 100%);">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
            <path d="M11 5L6 9H2v6h4l5 4V5z"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
          </svg>
        </div>
        <span class="preference-label">Som</span>
      </div>
      <div class="preference-item">
        <div class="preference-icon" style="background: linear-gradient(135deg, #AF52DE 0%, #BF5AF2 100%);">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
        </div>
        <span class="preference-label">Usuários</span>
      </div>
    </div>
  `
  createWindow(preferencesWindowId, "Preferências do Sistema", "preferences", contentHtml)
  appData.preferences.windowId = preferencesWindowId
}

function openAboutMac() {
  console.log("Abrindo Sobre Este Mac...")
  if (appData.about.windowId && document.getElementById(appData.about.windowId)) {
    const existingWindow = document.getElementById(appData.about.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const aboutWindowId = `about-window-${Date.now()}`
  const contentHtml = `
    <div class="about-mac-content">
      <div style="width: 80px; height: 80px; background: linear-gradient(135deg, #007AFF 0%, #0055CC 100%); border-radius: 16px; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 24px rgba(0,122,255,0.4); margin: 0 auto 20px;">
        <svg width="48" height="48" viewBox="0 0 16 16" fill="white">
          <path d="M11.182.008C11.148-.03 9.923.023 8.857 1.18c-1.066 1.156-.902 2.482-.878 2.516.024.034 1.52.087 2.475-1.258.955-1.345.762-2.391.728-2.43zm3.314 11.733c-.048-.096-2.325-1.234-2.113-3.422.212-2.189 1.675-2.789 1.698-2.854.023-.065-.597-.79-1.254-1.157a3.692 3.692 0 0 0-1.563-.434c-.108-.003-.483-.095-1.254.116-.508.139-1.653.589-1.968.607-.316.018-1.256-.522-2.267-.665-.647-.125-1.333.131-1.824.328-.49.196-1.422.754-2.074 2.237-.652 1.482-.311 3.83-.067 4.56.244.729.625 1.924 1.273 2.796.576.984 1.34 1.667 1.659 1.899.319.232 1.219.386 1.843.067.502-.308 1.408-.485 1.766-.472.357.013 1.061.154 1.782.539.571.197 1.111.115 1.652-.105.541-.221 1.324-1.059 2.238-2.758.347-.79.505-1.217.473-1.282z"/>
        </svg>
      </div>
      <h2>macOS Simulator</h2>
      <p>Versão 1.0</p>
      <div class="about-mac-divider"></div>
      <p>Processador: Intel Core i7</p>
      <p>Memória: 16 GB</p>
      <p>Gráficos: Intel Iris Plus</p>
      <div class="about-mac-divider"></div>
      <p>© 2025 Simulador macOS</p>
    </div>
  `
  const aboutWindow = createWindow(aboutWindowId, "Sobre Este Mac", "about", contentHtml)
  if (aboutWindow) {
    aboutWindow.style.width = "480px"
    aboutWindow.style.height = "520px"
    appData.about.windowId = aboutWindowId
  }
}

// --- Application Specific Functions ---
function processTerminalCommand(command) {
  const commands = {
    help: "Comandos disponíveis: help, clear, date, echo, ls, pwd, whoami",
    clear: "",
    date: new Date().toString(),
    ls: "Documentos  Downloads  Desktop  Pictures",
    pwd: "/Users/user",
    whoami: "user",
  }

  if (command === "clear") {
    const terminalContent = document.querySelector("#terminal-content")
    terminalContent.innerHTML = `
      <div class="terminal-input-line">
        <span class="terminal-prompt">user@macOS ~ %</span>
        <input type="text" class="terminal-input" id="terminal-input" autocomplete="off">
      </div>
    `
    setupTerminal(document.querySelector(".window[data-type='terminal']"))
    return ""
  }

  if (command.startsWith("echo ")) {
    return command.substring(5)
  }

  return commands[command] || `comando não encontrado: ${command}`
}

function openAppStore() {
  console.log("Abrindo App Store...")
  if (appData.appstore.windowId && document.getElementById(appData.appstore.windowId)) {
    const existingWindow = document.getElementById(appData.appstore.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const appstoreWindowId = `appstore-window-${Date.now()}`
  const contentHtml = `
    <div class="appstore-header">
      <h1>App Store</h1>
      <input type="text" placeholder="Buscar apps, jogos e muito mais..." style="width: 300px; padding: 8px; border-radius: 8px; border: 1px solid #ccc;">
    </div>
    <div class="appstore-content">
      <h2>Apps em Destaque</h2>
      <div class="appstore-grid">
        <div class="app-card">
          <div class="app-icon" style="background: linear-gradient(135deg, #667EEA 0%, #764BA2 100%); width: 80px; height: 80px; border-radius: 16px; display: flex; align-items: center; justify-content: center; font-size: 40px;">📱</div>
          <h3>App Exemplo 1</h3>
          <p>Produtividade</p>
          <button style="background: #007AFF; color: white; border: none; padding: 6px 16px; border-radius: 12px; cursor: pointer;">Obter</button>
        </div>
        <div class="app-card">
          <div class="app-icon" style="background: linear-gradient(135deg, #F093FB 0%, #F5576C 100%); width: 80px; height: 80px; border-radius: 16px; display: flex; align-items: center; justify-content: center; font-size: 40px;">🎮</div>
          <h3>App Exemplo 2</h3>
          <p>Jogos</p>
          <button style="background: #007AFF; color: white; border: none; padding: 6px 16px; border-radius: 12px; cursor: pointer;">Obter</button>
        </div>
        <div class="app-card">
          <div class="app-icon" style="background: linear-gradient(135deg, #4FACFE 0%, #00F2FE 100%); width: 80px; height: 80px; border-radius: 16px; display: flex; align-items: center; justify-content: center; font-size: 40px;">🎨</div>
          <h3>App Exemplo 3</h3>
          <p>Design</p>
          <button style="background: #007AFF; color: white; border: none; padding: 6px 16px; border-radius: 12px; cursor: pointer;">Obter</button>
        </div>
      </div>
    </div>
  `
  createWindow(appstoreWindowId, "App Store", "appstore", contentHtml)
  appData.appstore.windowId = appstoreWindowId
}

function openCalendar() {
  console.log("Abrindo Calendário...")
  if (appData.calendar.windowId && document.getElementById(appData.calendar.windowId)) {
    const existingWindow = document.getElementById(appData.calendar.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const calendarWindowId = `calendar-window-${Date.now()}`
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const today = now.getDate()

  const monthNames = [
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
  ]

  // Get first day of month and number of days
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  // Generate calendar days
  let calendarDays = ""

  // Empty cells before first day
  for (let i = 0; i < firstDay; i++) {
    calendarDays += '<div class="calendar-day empty"></div>'
  }

  // Days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    const isToday = day === today
    calendarDays += `<div class="calendar-day${isToday ? " today" : ""}">${day}</div>`
  }

  const contentHtml = `
    <div class="calendar-header">
      <h2>${monthNames[month]} ${year}</h2>
      <div>
        <button class="calendar-nav-btn" id="prev-month">◀</button>
        <button class="calendar-nav-btn" id="next-month">▶</button>
      </div>
    </div>
    <div class="calendar-grid">
      <div class="calendar-day-header">Dom</div>
      <div class="calendar-day-header">Seg</div>
      <div class="calendar-day-header">Ter</div>
      <div class="calendar-day-header">Qua</div>
      <div class="calendar-day-header">Qui</div>
      <div class="calendar-day-header">Sex</div>
      <div class="calendar-day-header">Sáb</div>
      ${calendarDays}
    </div>
    <div class="calendar-events">
      <h3>Eventos de Hoje</h3>
      <div class="event-item">
        <span style="color: #007AFF;">●</span> Reunião - 10:00
      </div>
      <div class="event-item">
        <span style="color: #FF2D55;">●</span> Almoço - 12:30
      </div>
    </div>
  `
  createWindow(calendarWindowId, "Calendário", "calendar", contentHtml)
  appData.calendar.windowId = calendarWindowId
}

function openGames() {
  console.log("Abrindo Jogos...")
  if (appData.games.windowId && document.getElementById(appData.games.windowId)) {
    const existingWindow = document.getElementById(appData.games.windowId)
    if (existingWindow.style.display === "none") {
      existingWindow.style.display = "flex"
    }
    bringWindowToFront(existingWindow)
    return
  }

  const gamesWindowId = `games-window-${Date.now()}`
  const contentHtml = `
    <div class="games-menu">
      <button class="game-menu-btn" data-game="tictactoe">Jogo da Velha</button>
      <button class="game-menu-btn" data-game="memory">Jogo da Memória</button>
      <button class="game-menu-btn" data-game="snake">Snake</button>
    </div>
    <div class="game-container" id="game-container">
      <div class="game-welcome">
        <h2>🎮 Bem-vindo aos Jogos!</h2>
        <p>Escolha um jogo no menu acima para começar</p>
      </div>
    </div>
  `
  const gamesWindow = createWindow(gamesWindowId, "Jogos", "games", contentHtml)
  if (gamesWindow) {
    appData.games.windowId = gamesWindowId
    setupGamesMenu(gamesWindow)
  }
}

function setupGamesMenu(gamesWindow) {
  const menuButtons = gamesWindow.querySelectorAll(".game-menu-btn")
  const gameContainer = gamesWindow.querySelector("#game-container")

  menuButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const game = btn.dataset.game
      menuButtons.forEach((b) => b.classList.remove("active"))
      btn.classList.add("active")

      if (gameContainer.snakeCleanup) {
        gameContainer.snakeCleanup()
        delete gameContainer.snakeCleanup
      }

      switch (game) {
        case "tictactoe":
          loadTicTacToe(gameContainer)
          break
        case "memory":
          loadMemoryGame(gameContainer)
          break
        case "snake":
          loadSnakeGame(gameContainer)
          break
      }
    })
  })
}

function loadTicTacToe(container) {
  container.innerHTML = `
    <div class="tictactoe-game">
      <h3>Jogo da Velha</h3>
      <div class="tictactoe-board" id="tictactoe-board">
        ${Array(9)
          .fill(0)
          .map((_, i) => `<div class="tictactoe-cell" data-index="${i}"></div>`)
          .join("")}
      </div>
      <button class="game-reset-btn" id="tictactoe-reset">Reiniciar</button>
      <p class="game-status" id="tictactoe-status">Vez do X</p>
    </div>
  `

  let currentPlayer = "X"
  let board = Array(9).fill(null)
  let gameActive = true

  const cells = container.querySelectorAll(".tictactoe-cell")
  const status = container.querySelector("#tictactoe-status")
  const resetBtn = container.querySelector("#tictactoe-reset")

  const winPatterns = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ]

  function checkWinner() {
    for (const pattern of winPatterns) {
      const [a, b, c] = pattern
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return board[a]
      }
    }
    return board.includes(null) ? null : "empate"
  }

  cells.forEach((cell) => {
    cell.addEventListener("click", () => {
      const index = Number.parseInt(cell.dataset.index)
      if (!gameActive || board[index]) return

      board[index] = currentPlayer
      cell.textContent = currentPlayer
      cell.classList.add("taken")

      const winner = checkWinner()
      if (winner) {
        gameActive = false
        if (winner === "empate") {
          status.textContent = "Empate!"
        } else {
          status.textContent = `${winner} venceu!`
        }
      } else {
        currentPlayer = currentPlayer === "X" ? "O" : "X"
        status.textContent = `Vez do ${currentPlayer}`
      }
    })
  })

  resetBtn.addEventListener("click", () => {
    board = Array(9).fill(null)
    currentPlayer = "X"
    gameActive = true
    cells.forEach((cell) => {
      cell.textContent = ""
      cell.classList.remove("taken")
    })
    status.textContent = "Vez do X"
  })
}

function loadMemoryGame(container) {
  const emojis = ["🍎", "🍌", "🍇", "🍊", "🍓", "🍉", "🍒", "🍑"]
  const cards = [...emojis, ...emojis].sort(() => Math.random() - 0.5)

  container.innerHTML = `
    <div class="memory-game">
      <h3>Jogo da Memória</h3>
      <div class="memory-board" id="memory-board">
        ${cards
          .map(
            (emoji, i) => `
          <div class="memory-card" data-index="${i}" data-emoji="${emoji}">
            <div class="memory-card-inner">
              <div class="memory-card-front">?</div>
              <div class="memory-card-back">${emoji}</div>
            </div>
          </div>
        `,
          )
          .join("")}
      </div>
      <button class="game-reset-btn" id="memory-reset">Reiniciar</button>
      <p class="game-status" id="memory-status">Encontre os pares!</p>
    </div>
  `

  let flippedCards = []
  let matchedPairs = 0

  const cardElements = container.querySelectorAll(".memory-card")
  const status = container.querySelector("#memory-status")
  const resetBtn = container.querySelector("#memory-reset")

  cardElements.forEach((card) => {
    card.addEventListener("click", () => {
      if (flippedCards.length === 2 || card.classList.contains("flipped")) return

      card.classList.add("flipped")
      flippedCards.push(card)

      if (flippedCards.length === 2) {
        const [card1, card2] = flippedCards
        if (card1.dataset.emoji === card2.dataset.emoji) {
          matchedPairs++
          flippedCards = []
          if (matchedPairs === emojis.length) {
            status.textContent = "Parabéns! Você venceu!"
          }
        } else {
          setTimeout(() => {
            card1.classList.remove("flipped")
            card2.classList.remove("flipped")
            flippedCards = []
          }, 1000)
        }
      }
    })
  })

  resetBtn.addEventListener("click", () => {
    loadMemoryGame(container)
  })
}

function loadSnakeGame(container) {
  container.innerHTML = `
    <div class="snake-game">
      <h3>Snake</h3>
      <canvas id="snake-canvas" width="400" height="400"></canvas>
      <button class="game-reset-btn" id="snake-reset">Reiniciar</button>
      <p class="game-status" id="snake-status">Use as setas para mover. Pontos: 0</p>
    </div>
  `

  const canvas = container.querySelector("#snake-canvas")
  const ctx = canvas.getContext("2d")
  const status = container.querySelector("#snake-status")
  const resetBtn = container.querySelector("#snake-reset")

  const gridSize = 20
  const tileCount = 20

  const snake = [{ x: 10, y: 10 }]
  let food = { x: 15, y: 15 }
  let dx = 0
  let dy = 0
  let score = 0
  let gameLoop = null
  let gameActive = true

  function drawGame() {
    // Clear canvas
    ctx.fillStyle = "#f0f0f0"
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // Draw snake
    ctx.fillStyle = "#34C759"
    snake.forEach((segment) => {
      ctx.fillRect(segment.x * gridSize, segment.y * gridSize, gridSize - 2, gridSize - 2)
    })

    // Draw food
    ctx.fillStyle = "#FF3B30"
    ctx.fillRect(food.x * gridSize, food.y * gridSize, gridSize - 2, gridSize - 2)
  }

  function moveSnake() {
    if (!gameActive || (dx === 0 && dy === 0)) {
      drawGame()
      return
    }

    const head = { x: snake[0].x + dx, y: snake[0].y + dy }

    // Check wall collision
    if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount) {
      gameOver()
      return
    }

    // Check self collision
    if (snake.some((segment) => segment.x === head.x && segment.y === head.y)) {
      gameOver()
      return
    }

    snake.unshift(head)

    // Check food collision
    if (head.x === food.x && head.y === food.y) {
      score++
      status.textContent = `Use as setas para mover. Pontos: ${score}`
      do {
        food = {
          x: Math.floor(Math.random() * tileCount),
          y: Math.floor(Math.random() * tileCount),
        }
      } while (snake.some((segment) => segment.x === food.x && segment.y === food.y))
    } else {
      snake.pop()
    }

    drawGame()
  }

  function gameOver() {
    gameActive = false
    if (gameLoop) {
      clearInterval(gameLoop)
      gameLoop = null
    }
    status.textContent = `Game Over! Pontos: ${score}. Pressione Reiniciar para jogar novamente.`
  }

  function handleKeyPress(e) {
    // Only change direction if game is active
    if (!gameActive) return

    if (e.key === "ArrowUp" && dy === 0) {
      dx = 0
      dy = -1
      e.preventDefault()
    } else if (e.key === "ArrowDown" && dy === 0) {
      dx = 0
      dy = 1
      e.preventDefault()
    } else if (e.key === "ArrowLeft" && dx === 0) {
      dx = -1
      dy = 0
      e.preventDefault()
    } else if (e.key === "ArrowRight" && dx === 0) {
      dx = 1
      dy = 0
      e.preventDefault()
    }
  }

  document.addEventListener("keydown", handleKeyPress)

  drawGame()

  gameLoop = setInterval(moveSnake, 150)

  function cleanup() {
    if (gameLoop) {
      clearInterval(gameLoop)
      gameLoop = null
    }
    document.removeEventListener("keydown", handleKeyPress)
  }

  resetBtn.addEventListener("click", () => {
    cleanup()
    loadSnakeGame(container)
  })

  container.snakeCleanup = cleanup
}

// --- Initialize the OS ---
function initializeOS() {
  console.log("Sistema operacional inicializando...")

  try {
    // Get login screen elements
    loginScreen = document.getElementById("login-screen")
    loginPassword = document.getElementById("login-password")
    loginButton = document.getElementById("login-button")
    loginTime = document.getElementById("login-time")
    osContainer = document.getElementById("os-container")

    // Check if already logged in
    if (localStorage.getItem("loggedIn") === "true") {
      loginScreen.style.display = "none"
      osContainer.style.display = "block"
    } else {
      // Setup login
      setInterval(updateLoginTime, 1000)
      updateLoginTime()

      loginButton.addEventListener("click", handleLogin)
      loginPassword.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          handleLogin()
        }
      })
    }

    // Get DOM elements
    desktop = document.getElementById("desktop")
    dock = document.getElementById("dock")
    windowTemplate = document.getElementById("window-template")
    notepadIcon = document.getElementById("notepad-icon")
    folderIcon = document.getElementById("folder-icon")
    runningAppsContainer = document.getElementById("running-apps-container")
    currentTimeSpan = document.getElementById("current-time")
    messageBox = document.getElementById("message-box")
    messageText = document.getElementById("message-text")
    closeMessageBoxBtn = document.getElementById("close-message-btn")

    if (!desktop || !dock || !windowTemplate || !notepadIcon || !folderIcon) {
      throw new Error("Elementos essenciais do DOM não encontrados")
    }

    // Set up event listeners
    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)

    // Message box
    if (closeMessageBoxBtn) {
      closeMessageBoxBtn.addEventListener("click", hideMessage)
    }

    if (messageBox) {
      messageBox.addEventListener("click", (e) => {
        if (e.target === messageBox) hideMessage()
      })
    }

    // Desktop icons
    notepadIcon.addEventListener("dblclick", openNotepad)
    folderIcon.addEventListener("dblclick", openFolder)

    const safariIcon = document.getElementById("safari-icon")
    const calculatorIcon = document.getElementById("calculator-icon")
    const calendarIcon = document.getElementById("calendar-icon")
    const gamesIcon = document.getElementById("games-icon")

    if (safariIcon) safariIcon.addEventListener("dblclick", openSafari)
    if (calculatorIcon) calculatorIcon.addEventListener("dblclick", openCalculator)
    if (calendarIcon) calendarIcon.addEventListener("dblclick", openCalendar)
    if (gamesIcon) gamesIcon.addEventListener("dblclick", openGames)

    // Dock items
    const finderDock = document.getElementById("finder-dock")
    const safariDock = document.getElementById("safari-dock")
    const terminalDock = document.getElementById("terminal-dock")
    const preferencesDock = document.getElementById("preferences-dock")

    if (finderDock)
      finderDock.addEventListener("click", (e) => {
        e.stopPropagation()
        const windowId = finderDock.dataset.windowId
        if (windowId) {
          const windowEl = document.getElementById(windowId)
          if (windowEl) {
            if (windowEl.style.display === "none") {
              windowEl.style.display = "flex"
              finderDock.classList.remove("minimized")
              bringWindowToFront(windowEl)
            } else {
              minimizeWindow(windowEl)
            }
            return
          }
        }
        openFolder()
      })

    if (safariDock)
      safariDock.addEventListener("click", (e) => {
        e.stopPropagation()
        const windowId = safariDock.dataset.windowId
        if (windowId) {
          const windowEl = document.getElementById(windowId)
          if (windowEl) {
            if (windowEl.style.display === "none") {
              windowEl.style.display = "flex"
              safariDock.classList.remove("minimized")
              bringWindowToFront(windowEl)
            } else {
              minimizeWindow(windowEl)
            }
            return
          }
        }
        openSafari()
      })

    if (terminalDock)
      terminalDock.addEventListener("click", (e) => {
        e.stopPropagation()
        const windowId = terminalDock.dataset.windowId
        if (windowId) {
          const windowEl = document.getElementById(windowId)
          if (windowEl) {
            if (windowEl.style.display === "none") {
              windowEl.style.display = "flex"
              terminalDock.classList.remove("minimized")
              bringWindowToFront(windowEl)
            } else {
              minimizeWindow(windowEl)
            }
            return
          }
        }
        openTerminal()
      })

    if (preferencesDock)
      preferencesDock.addEventListener("click", (e) => {
        e.stopPropagation()
        const windowId = preferencesDock.dataset.windowId
        if (windowId) {
          const windowEl = document.getElementById(windowId)
          if (windowEl) {
            if (windowEl.style.display === "none") {
              windowEl.style.display = "flex"
              preferencesDock.classList.remove("minimized")
              bringWindowToFront(windowEl)
            } else {
              minimizeWindow(windowEl)
            }
            return
          }
        }
        openPreferences()
      })

    // Apple menu
    const appleMenu = document.getElementById("apple-menu")
    const appleMenuDropdown = document.getElementById("apple-menu-dropdown")
    const aboutMac = document.getElementById("about-mac")
    const preferencesMenu = document.getElementById("preferences-menu")
    const logoutMenu = document.getElementById("logout-menu")

    if (appleMenu && appleMenuDropdown) {
      appleMenu.addEventListener("click", (e) => {
        e.stopPropagation()
        appleMenuDropdown.style.display = appleMenuDropdown.style.display === "none" ? "block" : "none"
      })

      document.addEventListener("click", () => {
        appleMenuDropdown.style.display = "none"
      })
    }

    if (aboutMac)
      aboutMac.addEventListener("click", () => {
        openAboutMac()
        appleMenuDropdown.style.display = "none"
      })

    if (preferencesMenu)
      preferencesMenu.addEventListener("click", () => {
        openPreferences()
        appleMenuDropdown.style.display = "none"
      })

    if (logoutMenu)
      logoutMenu.addEventListener("click", () => {
        localStorage.removeItem("loggedIn")
        location.reload()
      })

    // Initialize clock
    if (currentTimeSpan) {
      setInterval(updateCurrentTime, 1000)
      updateCurrentTime()
    }

    console.log("Sistema operacional inicializado com sucesso!")
  } catch (error) {
    console.error("Erro ao inicializar o sistema operacional:", error)
    alert("Ocorreu um erro ao inicializar o sistema. Por favor, recarregue a página.")
  }
}

function handleLogin() {
  // Placeholder for login logic
  localStorage.setItem("loggedIn", "true")
  loginScreen.style.display = "none"
  osContainer.style.display = "block"
}

// Start the OS when the DOM is fully loaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeOS)
} else {
  initializeOS()
}

// Make functions globally available for debugging
window.openNotepad = openNotepad
window.openFolder = openFolder
window.openSafari = openSafari
window.openCalculator = openCalculator
window.openTerminal = openTerminal
window.openPreferences = openPreferences
window.openAboutMac = openAboutMac
window.openAppStore = openAppStore
window.openCalendar = openCalendar
window.openGames = openGames
