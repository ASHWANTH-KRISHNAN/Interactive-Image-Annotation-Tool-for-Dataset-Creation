const canvas = document.getElementById('annotationCanvas');
const ctx = canvas.getContext('2d');
const imageUpload = document.getElementById('imageUpload');
const labelSelect = document.getElementById('labelSelect');
const customLabelInput = document.getElementById('customLabel');
const addLabelBtn = document.getElementById('addLabelBtn');
const annotationList = document.getElementById('annotationList');
const annCount = document.getElementById('annCount');
const saveBtn = document.getElementById('saveBtn');
const exportYoloBtn = document.getElementById('exportYoloBtn');
const exportCocoBtn = document.getElementById('exportCocoBtn');
const undoBtn = document.getElementById('undoBtn');
const redoBtn = document.getElementById('redoBtn');
const deleteBtn = document.getElementById('deleteBtn');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const imageCounter = document.getElementById('imageCounter');

let currentImage = null;
let currentImageName = '';
let annotations = [];
let selectedAnnIndex = -1;
let historyStack = [];
let redoStack = [];
let isDrawing = false;
let startX = 0, startY = 0;
let currentRect = null;
let scaleX = 1, scaleY = 1;

// Initialize dark mode check
if(localStorage.getItem('theme') === 'dark') {
    document.body.classList.add('dark-mode');
    themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
}

// Theme Toggle Handler
themeToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    themeToggleBtn.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    drawCanvas();
});

// Custom Label Add
addLabelBtn.addEventListener('click', () => {
    const val = customLabelInput.value.trim();
    if (val) {
        // Prevent duplicate labels
        if ([...labelSelect.options].some(opt => opt.value === val)) {
            labelSelect.value = val;
            customLabelInput.value = '';
            return;
        }
        const option = document.createElement('option');
        option.value = val;
        option.textContent = val;
        labelSelect.appendChild(option);
        labelSelect.value = val;
        customLabelInput.value = '';
    }
});

// Save State for Undo/Redo
function saveState() {
    // deep copy the annotations array
    historyStack.push(JSON.parse(JSON.stringify(annotations)));
    redoStack = []; // A new action clears forward history
}

// Upload Image to Server
imageUpload.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        const res = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        
        if (data.filename) {
            currentImageName = data.filename;
            imageCounter.textContent = `Current: ${currentImageName}`;
            
            // Load the newly saved image from server into canvas
            currentImage = new Image();
            // Cache bypass for immediate reload of same-name edits if any
            currentImage.src = `/images/${currentImageName}?t=${new Date().getTime()}`;
            currentImage.onload = () => {
                canvas.width = currentImage.width;
                canvas.height = currentImage.height;
                // Fetch previous annotations if they exist in dataset
                fetchAnnotations();
            };
        } else if (data.error) {
            alert(data.error);
        }
    } catch (err) {
        console.error("Upload failed", err);
        alert("Upload request failed!");
    }
});

// Fetch existing annotations from server JSON
async function fetchAnnotations() {
    try {
        const res = await fetch(`/annotations/${currentImageName}`);
        const data = await res.json();
        
        if (data && data.annotations) {
            annotations = data.annotations;
            
            // Add any missing custom labels from JSON to the dropdown
            annotations.forEach(ann => {
                const exists = [...labelSelect.options].some(opt => opt.value === ann.label);
                if (!exists) {
                    const opt = document.createElement('option');
                    opt.value = ann.label;
                    opt.textContent = ann.label;
                    labelSelect.appendChild(opt);
                }
            });
        } else {
            annotations = [];
        }
        
        historyStack = [];
        redoStack = [];
        selectedAnnIndex = -1;
        saveState(); // push initial load state
        
        drawCanvas();
        updateAnnList();
        
    } catch (err) {
        console.error("Failed to fetch annotations", err);
    }
}

// Helper: Real mouse pos considering responsive CSS canvas
function getMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    // Scale equals drawn dimension / actual display dimension
    scaleX = canvas.width / rect.width;
    scaleY = canvas.height / rect.height;
    
    return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
    };
}

// Canvas Mouse Interactions
canvas.addEventListener('mousedown', (e) => {
    if (!currentImage) return;
    
    const { x, y } = getMousePos(e);
    
    // Check if clicked inside existing box (Selection logic)
    // Reverse loop to pick topmost if overlapping
    let clickedIdx = -1;
    for (let i = annotations.length - 1; i >= 0; i--) {
        const ann = annotations[i];
        if (x >= ann.x && x <= ann.x + ann.width &&
            y >= ann.y && y <= ann.y + ann.height) {
            clickedIdx = i;
            break;
        }
    }
    
    if (clickedIdx !== -1) {
        selectedAnnIndex = clickedIdx;
        drawCanvas();
        updateAnnList();
        return; // don't start drawing new box
    }
    
    // Start drawing
    selectedAnnIndex = -1;
    updateAnnList();
    isDrawing = true;
    startX = x;
    startY = y;
});

canvas.addEventListener('mousemove', (e) => {
    if (!isDrawing || !currentImage) return;
    
    const { x, y } = getMousePos(e);
    
    // Calculate top-left and w/h ensuring positive dimensions regardless of drag direction
    currentRect = {
        x: Math.min(startX, x),
        y: Math.min(startY, y),
        width: Math.abs(x - startX),
        height: Math.abs(y - startY)
    };
    
    drawCanvas();
    drawRect(currentRect, 'rgba(79, 70, 229, 0.4)', true, '#4f46e5');
});

canvas.addEventListener('mouseup', (e) => {
    if (!isDrawing) return;
    isDrawing = false;
    
    // Require minimum 5x5 box to save
    if (currentRect && currentRect.width > 5 && currentRect.height > 5) {
        annotations.push({
            label: labelSelect.value,
            ...currentRect
        });
        saveState();
        selectedAnnIndex = annotations.length - 1;
        updateAnnList();
    }
    
    currentRect = null;
    drawCanvas();
});

canvas.addEventListener('mouseout', () => {
    if (isDrawing) {
        isDrawing = false;
        currentRect = null;
        drawCanvas();
    }
});

// Canvas Renderer
function drawCanvas() {
    if (!currentImage) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Draw original image exactly 1:1 on the buffer array
    ctx.drawImage(currentImage, 0, 0, canvas.width, canvas.height);
    
    annotations.forEach((ann, idx) => {
        const isSelected = idx === selectedAnnIndex;
        const colorFill = isSelected ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)';
        const colorStroke = isSelected ? '#10b981' : '#ef4444';
        
        drawRect(ann, colorFill, false, colorStroke);
        
        // Draw label text
        ctx.fillStyle = colorStroke;
        ctx.font = '16px Inter, sans-serif';
        const padding = 6;
        const textWidth = ctx.measureText(ann.label).width;
        
        // Background for text
        ctx.fillRect(ann.x, ann.y - 24, textWidth + padding * 2, 24);
        
        // Text
        ctx.fillStyle = '#fff';
        ctx.textBaseline = 'middle';
        ctx.fillText(ann.label, ann.x + padding, ann.y - 12);
    });
}

// Geometric Drawing helper
function drawRect(rect, fillColor, isDashed, strokeColor) {
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.width, rect.height);
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = strokeColor || '#fff';
    if (isDashed) {
        ctx.setLineDash([5, 5]);
    } else {
        ctx.setLineDash([]);
    }
    ctx.stroke();
    ctx.setLineDash([]); // reset
}

// Sidebar list updater
function updateAnnList() {
    annotationList.innerHTML = '';
    annCount.textContent = annotations.length;
    
    annotations.forEach((ann, idx) => {
        const li = document.createElement('li');
        li.className = `annotation-item ${idx === selectedAnnIndex ? 'active' : ''}`;
        
        // Shorten coordinates for UI
        const xStr = Math.round(ann.x);
        const yStr = Math.round(ann.y);
        const wStr = Math.round(ann.width);
        const hStr = Math.round(ann.height);
        
        li.innerHTML = `
            <div style="flex:1">
                <strong>${ann.label}</strong> 
                <div style="font-size:0.75rem; color:var(--text-muted)">[${xStr}, ${yStr}] w:${wStr} h:${hStr}</div>
            </div>
            <button class="del-ann-btn"><i class="fa-solid fa-xmark"></i></button>
        `;
        
        li.addEventListener('click', () => {
            selectedAnnIndex = idx;
            drawCanvas();
            updateAnnList();
        });
        
        const delBtn = li.querySelector('.del-ann-btn');
        delBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // prevent list item click triggered
            deleteAnnotation(idx);
        });
        
        annotationList.appendChild(li);
    });
}

function deleteAnnotation(idx) {
    annotations.splice(idx, 1);
    if (selectedAnnIndex === idx) {
        selectedAnnIndex = -1;  // Unselect if deleted current
    } else if (selectedAnnIndex > idx) {
        selectedAnnIndex--;     // Shift pointer down
    }
    saveState();
    drawCanvas();
    updateAnnList();
}

// Keyboard shortcuts global
document.addEventListener('keydown', (e) => {
    // Delete pressed
    if ((e.key === 'Delete' || e.key === 'Backspace') && selectedAnnIndex !== -1) {
        // Only if we aren't typing in inputs!
        if(e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
            deleteAnnotation(selectedAnnIndex);
            e.preventDefault();
        }
    }
    // Ctrl+Z Undo
    if (e.ctrlKey && e.key === 'z') {
        undo();
        e.preventDefault();
    }
    // Ctrl+Y Redo
    if (e.ctrlKey && e.key === 'y') {
        redo();
        e.preventDefault();
    }
});

// UI Button handlers
undoBtn.addEventListener('click', undo);
redoBtn.addEventListener('click', redo);
deleteBtn.addEventListener('click', () => {
    if (selectedAnnIndex !== -1) deleteAnnotation(selectedAnnIndex);
});

function undo() {
    if(historyStack.length > 1) { // 1 means initial blank state or loaded state
        redoStack.push(historyStack.pop());
        const previousState = historyStack[historyStack.length - 1];
        annotations = JSON.parse(JSON.stringify(previousState)); // Deep restore
        selectedAnnIndex = -1;
        drawCanvas();
        updateAnnList();
    }
}

function redo() {
    if(redoStack.length > 0) {
        const nextState = redoStack.pop();
        historyStack.push(nextState);
        annotations = JSON.parse(JSON.stringify(nextState)); // Deep restore
        selectedAnnIndex = -1;
        drawCanvas();
        updateAnnList();
    }
}

// Submitting annotations
saveBtn.addEventListener('click', async () => {
    if (!currentImageName) return alert("Nothing to save! Please upload an image first.");
    
    // Prepare JSON payload
    const payload = {
        image: currentImageName,
        image_width: canvas.width,
        image_height: canvas.height,
        annotations: annotations
    };
    
    // visual feedback
    const originalText = saveBtn.innerHTML;
    saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
    saveBtn.disabled = true;
    
    try {
        const res = await fetch('/save_annotations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        if (res.ok) {
            // green flash
            saveBtn.style.background = '#059669';
            setTimeout(() => {
                saveBtn.style.background = '';
                saveBtn.innerHTML = originalText;
                saveBtn.disabled = false;
            }, 1000);
        } else {
            throw new Error("Bad response");
        }
    } catch (e) {
        console.error(e);
        alert("Failed to save annotations. Check python backend console.");
        saveBtn.innerHTML = originalText;
        saveBtn.disabled = false;
    }
});

// Exporting 
exportYoloBtn.addEventListener('click', () => {
    if (!currentImageName) return alert("No active image.");
    window.location.href = `/export/yolo/${currentImageName}`;
});

exportCocoBtn.addEventListener('click', () => {
    window.location.href = `/export/coco`; // global
});
