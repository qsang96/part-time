/**
 * ========================================
 * 아르바이트 근무표 관리 시스템
 * Part-Time Employee Schedule Manager
 * ========================================
 * 
 * Features:
 * - Employee management (Add/Delete)
 * - Schedule period selection (1-4 weeks)
 * - Cell editing with shortcuts (DO, FT, O, C)
 * - Automatic work hours calculation
 * - PDF export functionality
 * - CSV export for Excel
 * - LocalStorage data persistence
 */

// ========================================
// Global State Management
// ========================================

const STATE = {
    employees: [],
    scheduleData: {},
    period: 4, // Default: 4 weeks (monthly)
    startDate: new Date(),
    storeTitle: '매장명 아르바이트 근무표'
};

// ========================================
// Constants & Configuration
// ========================================

const SHORTCUTS = {
    'DO': { type: 'dayoff', display: '휴무', class: 'cell-do' },
    'FT': { type: 'fulltime', display: '전일', class: 'cell-ft' },
    'O': { type: 'open', display: '오픈', class: 'cell-open', badge: 'O' },
    'C': { type: 'close', display: '마감', class: 'cell-close', badge: 'C' }
};

const DAYS_OF_WEEK = ['일', '월', '화', '수', '목', '금', '토'];

// ========================================
// Utility Functions
// ========================================

/**
 * Format date as YYYY-MM-DD
 */
function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Get date object from string
 */
function parseDate(dateString) {
    return new Date(dateString + 'T00:00:00');
}

/**
 * Get the Sunday of the week containing the given date
 */
function getSundayOfWeek(date) {
    const day = date.getDay(); // 0 (Sunday) to 6 (Saturday)
    const diff = date.getDate() - day; // Calculate difference to Sunday
    const sunday = new Date(date);
    sunday.setDate(diff);
    return sunday;
}

/**
 * Generate array of dates for the schedule period
 * Always starts from Sunday of the week
 */
function generateDateRange(startDate, weeks) {
    const dates = [];
    const days = weeks * 7;
    
    // Start from the Sunday of the selected week
    const sunday = getSundayOfWeek(startDate);
    
    for (let i = 0; i < days; i++) {
        const date = new Date(sunday);
        date.setDate(date.getDate() + i);
        dates.push(date);
    }
    
    return dates;
}

/**
 * Calculate work hours from time string
 * Format: HH:MM~HH:MM
 */
function calculateHours(timeString) {
    if (!timeString || timeString.trim() === '') return 0;
    
    // Check for shortcuts
    const upper = timeString.toUpperCase().trim();
    if (upper === 'DO') return 0;
    if (upper === 'FT') return 8; // Default full-time hours
    
    // Parse time range: HH:MM~HH:MM or HH:MM-HH:MM
    const timePattern = /(\d{1,2}):(\d{2})\s*[~\-]\s*(\d{1,2}):(\d{2})/;
    const match = timeString.match(timePattern);
    
    if (!match) return 0;
    
    const startHour = parseInt(match[1]);
    const startMin = parseInt(match[2]);
    const endHour = parseInt(match[3]);
    const endMin = parseInt(match[4]);
    
    let hours = endHour - startHour;
    let minutes = endMin - startMin;
    
    // Handle case where end time is next day (e.g., 22:00~02:00)
    if (hours < 0) {
        hours += 24;
    }
    
    return hours + (minutes / 60);
}

/**
 * Parse cell value and determine its type
 */
function parseCellValue(value) {
    if (!value || value.trim() === '') {
        return { type: 'empty', display: '', class: '', badge: '' };
    }
    
    const upper = value.toUpperCase().trim();
    
    // Check for shortcuts
    if (SHORTCUTS[upper]) {
        return SHORTCUTS[upper];
    }
    
    // Check for time format with shortcut indicator
    // Examples: "09:00~18:00 O", "14:00~22:00 C"
    const timeWithBadge = value.match(/(\d{1,2}:\d{2}\s*[~\-]\s*\d{1,2}:\d{2})\s*([OC])/i);
    if (timeWithBadge) {
        const badge = timeWithBadge[2].toUpperCase();
        const className = badge === 'O' ? 'cell-open' : 'cell-close';
        return {
            type: 'time',
            display: timeWithBadge[1].trim(),
            class: className,
            badge: badge
        };
    }
    
    // Regular time format
    if (/\d{1,2}:\d{2}\s*[~\-]\s*\d{1,2}:\d{2}/.test(value)) {
        return {
            type: 'time',
            display: value.trim(),
            class: 'cell-regular',
            badge: ''
        };
    }
    
    // Unknown format - display as is
    return {
        type: 'text',
        display: value.trim(),
        class: 'cell-regular',
        badge: ''
    };
}

/**
 * Generate unique ID for employee
 */
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// ========================================
// LocalStorage Management
// ========================================

const STORAGE_KEY = 'parttime_schedule_data';

/**
 * Save state to LocalStorage
 */
function saveToLocalStorage() {
    try {
        const data = {
            employees: STATE.employees,
            scheduleData: STATE.scheduleData,
            period: STATE.period,
            startDate: formatDate(STATE.startDate),
            storeTitle: STATE.storeTitle
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
        console.error('Failed to save to LocalStorage:', error);
        alert('데이터 저장에 실패했습니다.');
    }
}

/**
 * Load state from LocalStorage
 */
function loadFromLocalStorage() {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        if (data) {
            const parsed = JSON.parse(data);
            STATE.employees = parsed.employees || [];
            STATE.scheduleData = parsed.scheduleData || {};
            STATE.period = parsed.period || 4;
            STATE.startDate = parsed.startDate ? parseDate(parsed.startDate) : new Date();
            STATE.storeTitle = parsed.storeTitle || '매장명 아르바이트 근무표';
            return true;
        }
    } catch (error) {
        console.error('Failed to load from LocalStorage:', error);
    }
    return false;
}

/**
 * Clear all data from LocalStorage
 */
function clearLocalStorage() {
    if (confirm('모든 데이터를 삭제하고 초기화하시겠습니까?')) {
        localStorage.removeItem(STORAGE_KEY);
        STATE.employees = [];
        STATE.scheduleData = {};
        STATE.period = 4;
        STATE.startDate = new Date();
        STATE.storeTitle = '매장명 아르바이트 근무표';
        renderScheduleTable();
        updatePeriodDisplay();
        alert('초기화가 완료되었습니다.');
    }
}

// ========================================
// Employee Management
// ========================================

/**
 * Add new employee
 */
function addEmployee(name) {
    if (!name || name.trim() === '') {
        alert('직원 이름을 입력해주세요.');
        return;
    }
    
    const employeeId = generateId();
    STATE.employees.push({
        id: employeeId,
        name: name.trim()
    });
    
    saveToLocalStorage();
    renderScheduleTable();
    
    // Clear input
    document.getElementById('employeeName').value = '';
}

/**
 * Delete employee
 */
function deleteEmployee(employeeId) {
    if (confirm('이 직원을 삭제하시겠습니까? 관련 스케줄 데이터도 함께 삭제됩니다.')) {
        STATE.employees = STATE.employees.filter(emp => emp.id !== employeeId);
        
        // Remove schedule data for this employee
        delete STATE.scheduleData[employeeId];
        
        saveToLocalStorage();
        renderScheduleTable();
    }
}

// ========================================
// Schedule Data Management
// ========================================

/**
 * Get cell value for specific employee and date
 */
function getCellValue(employeeId, dateString) {
    if (!STATE.scheduleData[employeeId]) {
        return '';
    }
    return STATE.scheduleData[employeeId][dateString] || '';
}

/**
 * Set cell value for specific employee and date
 */
function setCellValue(employeeId, dateString, value) {
    if (!STATE.scheduleData[employeeId]) {
        STATE.scheduleData[employeeId] = {};
    }
    STATE.scheduleData[employeeId][dateString] = value;
    saveToLocalStorage();
}

/**
 * Calculate total hours for an employee
 */
function calculateTotalHours(employeeId) {
    if (!STATE.scheduleData[employeeId]) {
        return 0;
    }
    
    const dates = generateDateRange(STATE.startDate, STATE.period);
    let totalHours = 0;
    
    dates.forEach(date => {
        const dateString = formatDate(date);
        const value = STATE.scheduleData[employeeId][dateString] || '';
        totalHours += calculateHoursMultiLine(value);
    });
    
    return totalHours;
}

// ========================================
// UI Rendering
// ========================================

/**
 * Update period display in header
 */
function updatePeriodDisplay() {
    // Get the actual Sunday that the schedule starts from
    const actualStartDate = getSundayOfWeek(STATE.startDate);
    const endDate = new Date(actualStartDate);
    endDate.setDate(endDate.getDate() + (STATE.period * 7) - 1);
    
    const startStr = formatDate(actualStartDate);
    const endStr = formatDate(endDate);
    
    document.getElementById('periodDisplay').textContent = 
        `${startStr} ~ ${endStr} (${STATE.period}주) - 일요일 시작`;
}

/**
 * Render the schedule table
 */
function renderScheduleTable() {
    const dates = generateDateRange(STATE.startDate, STATE.period);
    const tableHeader = document.getElementById('tableHeader');
    const tableBody = document.getElementById('tableBody');
    
    // Clear existing content
    tableHeader.innerHTML = '<th class="employee-col">직원</th>';
    tableBody.innerHTML = '';
    
    // Generate date headers
    dates.forEach(date => {
        const th = document.createElement('th');
        const dayOfWeek = DAYS_OF_WEEK[date.getDay()];
        const dateStr = `${date.getMonth() + 1}/${date.getDate()}`;
        
        th.classList.add('date-header');
        if (date.getDay() === 0) th.classList.add('sunday');
        if (date.getDay() === 6) th.classList.add('saturday');
        
        th.innerHTML = `
            <span class="day-name">${dayOfWeek}</span>
            <span class="date-info">${dateStr}</span>
        `;
        
        tableHeader.appendChild(th);
    });
    
    // Add total hours column
    const totalTh = document.createElement('th');
    totalTh.classList.add('total-col');
    totalTh.textContent = '총 시간';
    tableHeader.appendChild(totalTh);
    
    // Generate employee rows
    STATE.employees.forEach(employee => {
        const tr = document.createElement('tr');
        
        // Employee name cell
        const employeeTd = document.createElement('td');
        employeeTd.classList.add('employee-cell');
        employeeTd.innerHTML = `
            <span class="employee-name">${employee.name}</span>
            <button class="btn btn-delete" onclick="deleteEmployee('${employee.id}')">×</button>
        `;
        tr.appendChild(employeeTd);
        
        // Date cells
        dates.forEach(date => {
            const dateString = formatDate(date);
            const cellValue = getCellValue(employee.id, dateString);
            
            const td = document.createElement('td');
            td.classList.add('cell-container');
            
            // Render multi-line cell content
            td.innerHTML = renderMultiLineCell(cellValue);
            
            // Add click event for editing
            td.addEventListener('click', function() {
                editCell(this, employee.id, dateString);
            });
            
            tr.appendChild(td);
        });
        
        // Total hours cell
        const totalTd = document.createElement('td');
        const totalHours = calculateTotalHours(employee.id);
        totalTd.classList.add('total-hours');
        totalTd.textContent = `${totalHours.toFixed(1)} 시간`;
        tr.appendChild(totalTd);
        
        tableBody.appendChild(tr);
    });
}

/**
 * Render multi-line cell content
 * Format: Each line separated by newline or semicolon
 */
function renderMultiLineCell(value) {
    if (!value || value.trim() === '') {
        return '<div class="cell-empty">-</div>';
    }
    
    // Split by newline or semicolon
    const lines = value.split(/[\n;]/).map(line => line.trim()).filter(line => line);
    
    if (lines.length === 0) {
        return '<div class="cell-empty">-</div>';
    }
    
    let html = '<div class="cell-multi-line">';
    
    lines.forEach(line => {
        const cellData = parseCellValue(line);
        const className = cellData.class || 'cell-line';
        
        html += `<div class="${className} cell-line">`;
        
        if (cellData.display) {
            html += `<span class="cell-content">${cellData.display}</span>`;
            if (cellData.badge) {
                html += `<span class="cell-badge">${cellData.badge}</span>`;
            }
        }
        
        html += '</div>';
    });
    
    html += '</div>';
    return html;
}

/**
 * Calculate hours from multi-line cell value
 */
function calculateHoursMultiLine(value) {
    if (!value || value.trim() === '') return 0;
    
    const lines = value.split(/[\n;]/).map(line => line.trim()).filter(line => line);
    let totalHours = 0;
    
    lines.forEach(line => {
        totalHours += calculateHours(line);
    });
    
    return totalHours;
}

/**
 * Edit cell functionality with modal dialog
 */
function editCell(cellElement, employeeId, dateString) {
    const currentValue = getCellValue(employeeId, dateString);
    
    // Create modal overlay
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay';
    
    // Create modal container
    const modal = document.createElement('div');
    modal.className = 'modal-container';
    
    // Modal header
    const modalHeader = document.createElement('div');
    modalHeader.className = 'modal-header';
    modalHeader.textContent = '근무 시간 입력';
    
    // Show current entries if any
    const currentLines = currentValue ? currentValue.split(/[;\n]/).map(s => s.trim()).filter(s => s) : [];
    
    // Create list of current entries
    const entriesList = document.createElement('div');
    entriesList.className = 'cell-entries-list';
    
    const entries = [];
    
    const renderEntries = () => {
        entriesList.innerHTML = '';
        if (entries.length === 0) {
            entriesList.innerHTML = '<div class="entries-empty">항목이 없습니다. 아래 버튼으로 추가하세요.</div>';
        } else {
            entries.forEach((entry, index) => {
                const entryDiv = document.createElement('div');
                entryDiv.className = 'cell-entry-item';
                
                const entryText = document.createElement('span');
                entryText.textContent = entry;
                entryText.className = 'entry-text';
                
                const deleteBtn = document.createElement('button');
                deleteBtn.textContent = '×';
                deleteBtn.className = 'entry-delete-btn';
                deleteBtn.onclick = (e) => {
                    e.stopPropagation();
                    entries.splice(index, 1);
                    renderEntries();
                };
                
                entryDiv.appendChild(entryText);
                entryDiv.appendChild(deleteBtn);
                entriesList.appendChild(entryDiv);
            });
        }
    };
    
    // Initialize with current entries
    currentLines.forEach(line => entries.push(line));
    renderEntries();
    
    // Create selection buttons
    const buttonGroup = document.createElement('div');
    buttonGroup.className = 'cell-button-group';
    
    const fullTimeBtn = document.createElement('button');
    fullTimeBtn.textContent = '전일';
    fullTimeBtn.className = 'cell-option-btn btn-fulltime';
    fullTimeBtn.onclick = (e) => {
        e.stopPropagation();
        entries.push('FT');
        renderEntries();
    };
    
    const dayOffBtn = document.createElement('button');
    dayOffBtn.textContent = '휴일';
    dayOffBtn.className = 'cell-option-btn btn-dayoff';
    dayOffBtn.onclick = (e) => {
        e.stopPropagation();
        entries.push('DO');
        renderEntries();
    };
    
    const timeBtn = document.createElement('button');
    timeBtn.textContent = '시간';
    timeBtn.className = 'cell-option-btn btn-time';
    timeBtn.onclick = (e) => {
        e.stopPropagation();
        showTimeInput();
    };
    
    buttonGroup.appendChild(fullTimeBtn);
    buttonGroup.appendChild(dayOffBtn);
    buttonGroup.appendChild(timeBtn);
    
    // Create time input area (hidden by default)
    const timeInputDiv = document.createElement('div');
    timeInputDiv.className = 'cell-time-input';
    timeInputDiv.style.display = 'none';
    
    const timeInputLabel = document.createElement('input');
    timeInputLabel.type = 'text';
    timeInputLabel.placeholder = '라벨 (예: 주간, 마감)';
    timeInputLabel.className = 'time-label-input';
    
    const timeInput = document.createElement('input');
    timeInput.type = 'text';
    timeInput.placeholder = '09:00~18:00';
    timeInput.className = 'time-value-input';
    
    const timeAddBtn = document.createElement('button');
    timeAddBtn.textContent = '추가';
    timeAddBtn.className = 'time-add-btn';
    timeAddBtn.onclick = (e) => {
        e.stopPropagation();
        const label = timeInputLabel.value.trim();
        const time = timeInput.value.trim();
        
        if (time) {
            const entry = label ? `${label} ${time}` : time;
            entries.push(entry);
            renderEntries();
            timeInputLabel.value = '';
            timeInput.value = '';
            timeInputDiv.style.display = 'none';
        }
    };
    
    const timeCancelBtn = document.createElement('button');
    timeCancelBtn.textContent = '취소';
    timeCancelBtn.className = 'time-cancel-btn';
    timeCancelBtn.onclick = (e) => {
        e.stopPropagation();
        timeInputDiv.style.display = 'none';
        timeInputLabel.value = '';
        timeInput.value = '';
    };
    
    timeInputDiv.appendChild(timeInputLabel);
    timeInputDiv.appendChild(timeInput);
    timeInputDiv.appendChild(timeAddBtn);
    timeInputDiv.appendChild(timeCancelBtn);
    
    const showTimeInput = () => {
        timeInputDiv.style.display = 'flex';
        timeInputLabel.focus();
    };
    
    // Save and Cancel buttons
    const actionGroup = document.createElement('div');
    actionGroup.className = 'cell-action-group';
    
    const saveBtn = document.createElement('button');
    saveBtn.textContent = '저장';
    saveBtn.className = 'cell-save-btn';
    saveBtn.onclick = (e) => {
        e.stopPropagation();
        const newValue = entries.join(';');
        setCellValue(employeeId, dateString, newValue);
        closeModal();
    };
    
    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = '취소';
    cancelBtn.className = 'cell-cancel-btn';
    cancelBtn.onclick = (e) => {
        e.stopPropagation();
        closeModal();
    };
    
    actionGroup.appendChild(saveBtn);
    actionGroup.appendChild(cancelBtn);
    
    // Close modal function
    const closeModal = () => {
        document.body.removeChild(modalOverlay);
        renderScheduleTable();
    };
    
    // Close on overlay click
    modalOverlay.onclick = (e) => {
        if (e.target === modalOverlay) {
            closeModal();
        }
    };
    
    // Close on Escape key
    const escapeHandler = (e) => {
        if (e.key === 'Escape') {
            closeModal();
            document.removeEventListener('keydown', escapeHandler);
        }
    };
    document.addEventListener('keydown', escapeHandler);
    
    // Assemble modal
    modal.appendChild(modalHeader);
    modal.appendChild(entriesList);
    modal.appendChild(buttonGroup);
    modal.appendChild(timeInputDiv);
    modal.appendChild(actionGroup);
    
    modalOverlay.appendChild(modal);
    document.body.appendChild(modalOverlay);
    
    // Prevent propagation
    modal.onclick = (e) => {
        e.stopPropagation();
    };
}

// ========================================
// Export Functions
// ========================================

/**
 * Export schedule to PDF
 */
async function exportToPDF() {
    try {
        // Show loading message
        const originalText = document.getElementById('exportPdfBtn').innerHTML;
        document.getElementById('exportPdfBtn').innerHTML = '<span class="btn-icon">⏳</span> 생성 중...';
        document.getElementById('exportPdfBtn').disabled = true;
        
        // Get the print area
        const printArea = document.getElementById('printArea');
        
        // Use html2canvas to capture the table
        const canvas = await html2canvas(printArea, {
            scale: 2,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff'
        });
        
        // Create PDF using jsPDF
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
        });
        
        // Add title
        pdf.setFontSize(16);
        const title = STATE.storeTitle;
        pdf.text(title, 148, 15, { align: 'center' });
        
        // Calculate image dimensions
        const imgWidth = 277; // A4 landscape width - margins
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        
        // Add image to PDF
        const imgData = canvas.toDataURL('image/png');
        pdf.addImage(imgData, 'PNG', 10, 25, imgWidth, imgHeight);
        
        // Generate filename
        const filename = `근무표_${formatDate(STATE.startDate)}.pdf`;
        
        // Save PDF
        pdf.save(filename);
        
        // Restore button
        document.getElementById('exportPdfBtn').innerHTML = originalText;
        document.getElementById('exportPdfBtn').disabled = false;
        
    } catch (error) {
        console.error('PDF export failed:', error);
        alert('PDF 생성에 실패했습니다. 다시 시도해주세요.');
        document.getElementById('exportPdfBtn').innerHTML = '<span class="btn-icon">📄</span> PDF로 다운로드';
        document.getElementById('exportPdfBtn').disabled = false;
    }
}

/**
 * Export schedule to CSV
 */
function exportToCSV() {
    const dates = generateDateRange(STATE.startDate, STATE.period);
    
    // Create CSV header
    let csv = '직원';
    dates.forEach(date => {
        const dayOfWeek = DAYS_OF_WEEK[date.getDay()];
        const dateStr = `${date.getMonth() + 1}/${date.getDate()}`;
        csv += `,${dayOfWeek}(${dateStr})`;
    });
    csv += ',총 시간\n';
    
    // Create CSV rows
    STATE.employees.forEach(employee => {
        csv += employee.name;
        
        dates.forEach(date => {
            const dateString = formatDate(date);
            const value = getCellValue(employee.id, dateString);
            // Escape commas and quotes in cell values
            const escapedValue = value.includes(',') ? `"${value}"` : value;
            csv += `,${escapedValue}`;
        });
        
        const totalHours = calculateTotalHours(employee.id);
        csv += `,${totalHours.toFixed(1)}\n`;
    });
    
    // Create download link
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `근무표_${formatDate(STATE.startDate)}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ========================================
// Event Handlers
// ========================================

/**
 * Initialize event listeners
 */
function initEventListeners() {
    // Add employee button
    document.getElementById('addEmployeeBtn').addEventListener('click', () => {
        const name = document.getElementById('employeeName').value;
        addEmployee(name);
    });
    
    // Employee name input - Enter key
    document.getElementById('employeeName').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const name = document.getElementById('employeeName').value;
            addEmployee(name);
        }
    });
    
    // Period selection
    document.getElementById('periodSelect').addEventListener('change', (e) => {
        STATE.period = parseInt(e.target.value);
        saveToLocalStorage();
        renderScheduleTable();
        updatePeriodDisplay();
    });
    
    // Start date selection
    document.getElementById('startDate').addEventListener('change', (e) => {
        STATE.startDate = parseDate(e.target.value);
        saveToLocalStorage();
        renderScheduleTable();
        updatePeriodDisplay();
    });
    
    // Store title editing
    document.getElementById('storeTitle').addEventListener('blur', (e) => {
        STATE.storeTitle = e.target.textContent;
        saveToLocalStorage();
    });
    
    // PDF export button
    document.getElementById('exportPdfBtn').addEventListener('click', exportToPDF);
    
    // CSV export button
    document.getElementById('exportCsvBtn').addEventListener('click', exportToCSV);
    
    // Reset button
    document.getElementById('resetBtn').addEventListener('click', clearLocalStorage);
}

// ========================================
// Initialization
// ========================================

/**
 * Initialize the application
 */
function init() {
    // Load data from LocalStorage
    const dataLoaded = loadFromLocalStorage();
    
    // Set initial values
    document.getElementById('periodSelect').value = STATE.period;
    document.getElementById('startDate').value = formatDate(STATE.startDate);
    document.getElementById('storeTitle').textContent = STATE.storeTitle;
    
    // Initialize event listeners
    initEventListeners();
    
    // Render initial table
    renderScheduleTable();
    updatePeriodDisplay();
    
    // Show welcome message for first-time users
    if (!dataLoaded && STATE.employees.length === 0) {
        console.log('Welcome to 아르바이트 근무표 관리 시스템!');
    }
}

// Start the application when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// Make deleteEmployee function globally accessible
window.deleteEmployee = deleteEmployee;

