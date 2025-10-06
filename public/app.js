// Updated app.js - Frontend JavaScript for Simplified Merit System
let API_BASE = 'http://localhost:3000/api';

// Detect environment and set appropriate API base
if (window.location.protocol === 'https:') {
    API_BASE = `${window.location.protocol}//${window.location.host}/api`;
} else if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    API_BASE = `${window.location.protocol}//${window.location.host}/api`;
}

console.log('API Base URL configured:', API_BASE);

let connectionStatus = false;
let cachedData = {
    learners: [],
    teachers: [],
    grades: [],
    meritCodes: [],
    clubs: []
};

// Enhanced API call function with better error handling
async function apiCall(endpoint, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
        const url = `${API_BASE}${endpoint}`;
        console.log(`API Call: ${options.method || 'GET'} ${url}`);
        
        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                ...options.headers
            },
            ...options
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            let errorMessage;
            try {
                const errorText = await response.text();
                const errorJson = JSON.parse(errorText);
                errorMessage = errorJson.error || errorJson.message || `HTTP ${response.status}: ${response.statusText}`;
            } catch {
                errorMessage = `HTTP ${response.status}: ${response.statusText}`;
            }
            throw new Error(errorMessage);
        }

        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            const data = await response.json();
            console.log(`API Response for ${endpoint}:`, data);
            return data;
        } else {
            const text = await response.text();
            console.log(`API Response (text) for ${endpoint}:`, text);
            return { message: text };
        }
    } catch (error) {
        console.error(`API Error for ${endpoint}:`, error);
        
        if (error.name === 'AbortError') {
            throw new Error('Request timeout - server may be down');
        } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
            throw new Error(`Cannot connect to server at ${API_BASE} - check if server is running`);
        } else {
            throw error;
        }
    }
}

// Tab functionality
function showTab(tabName) {
    console.log('Showing tab:', tabName);
    
    // Remove active class from all tabs and buttons
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    document.querySelectorAll('.tab-button').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Add active class to selected tab and button
    const tabElement = document.getElementById(tabName);
    if (tabElement) {
        tabElement.classList.add('active');
    }
    
    // Find and activate the corresponding button
    const buttonElement = document.querySelector(`button[onclick="showTab('${tabName}')"]`);
    if (buttonElement) {
        buttonElement.classList.add('active');
    }
    
    // Load tab data
    loadTabData(tabName);
}

function loadTabData(tabName) {
    console.log(`Loading data for tab: ${tabName}`);
    switch(tabName) {
        case 'dashboard':
            loadDashboardStats();
            break;
        case 'learners':
            loadLearners();
            loadFormData();
            break;
        case 'teachers':
            loadTeachers();
            loadFormData();
            break;
        case 'leaderboard':
            loadLeaderboard();
            break;
        case 'assign-merits':
            loadAssignMeritsData();
            loadMerits();
            break;
        case 'merit-codes':
            loadMeritCodes();
            break;
        case 'debug':
            loadDebugInfo();
            break;
    }
}

// Connection check
async function checkConnection() {
    const statusEl = document.getElementById('statusText');
    const connectionEl = document.getElementById('connectionStatus');
    
    if (statusEl) statusEl.textContent = 'Checking connection...';
    if (connectionEl) connectionEl.className = 'connection-status';
    
    try {
        const data = await apiCall('/health');
        
        if (data.status === 'OK') {
            if (statusEl) statusEl.textContent = `Connected - Database: ${data.database}`;
            if (connectionEl) connectionEl.className = 'connection-status status-connected';
            connectionStatus = true;
        } else {
            if (statusEl) statusEl.textContent = `Error - ${data.database || 'Unknown error'}`;
            if (connectionEl) connectionEl.className = 'connection-status status-error';
            connectionStatus = false;
        }
    } catch (error) {
        if (statusEl) statusEl.textContent = `Connection Failed - ${error.message}`;
        if (connectionEl) connectionEl.className = 'connection-status status-error';
        connectionStatus = false;
        console.error('Connection check failed:', error);
    }
}

// Dashboard stats loading
async function loadDashboardStats() {
    console.log('Loading dashboard statistics...');
    
    try {
        const data = await apiCall('/stats');
        
        const elements = {
            totalLearners: document.getElementById('totalLearners'),
            totalTeachers: document.getElementById('totalTeachers'),
            totalMerits: document.getElementById('totalMerits'),
            totalPoints: document.getElementById('totalPoints')
        };
        
        if (elements.totalLearners) elements.totalLearners.textContent = data.totalLearners?.count ?? 0;
        if (elements.totalTeachers) elements.totalTeachers.textContent = data.totalTeachers?.count ?? 0;
        if (elements.totalMerits) elements.totalMerits.textContent = data.totalMeritEntries?.count ?? 0;
        if (elements.totalPoints) elements.totalPoints.textContent = data.totalMeritsAwarded?.total ?? 0;
        
        // Show club distribution
        const clubStatsEl = document.getElementById('clubStats');
        if (clubStatsEl && data.clubDistribution) {
            let clubHtml = '<h4>Club Distribution</h4>';
            Object.entries(data.clubDistribution).forEach(([club, count]) => {
                const clubColor = getClubColor(club);
                clubHtml += `<div class="club-stat" style="color: ${clubColor};">${club}: ${count} students</div>`;
            });
            clubStatsEl.innerHTML = clubHtml;
        }
        
        console.log('Dashboard stats loaded successfully');
    } catch (error) {
        console.error('Error loading dashboard stats:', error);
        ['totalLearners', 'totalTeachers', 'totalMerits', 'totalPoints'].forEach(id => {
            const element = document.getElementById(id);
            if (element) element.textContent = 'Error';
        });
    }
}

function getClubColor(club) {
    if (club.includes('Blue')) return '#2196F3';
    if (club.includes('Red')) return '#f44336';
    if (club.includes('White')) return '#9E9E9E';
    return '#666';
}

// Form data loading
async function loadFormData() {
    console.log('Loading form data (grades and teachers)...');
    
    try {
        const [grades, teachers] = await Promise.all([
            apiCall('/grades'),
            apiCall('/teachers')
        ]);
        
        cachedData.grades = grades || [];
        cachedData.teachers = teachers || [];
        
        console.log('Form data loaded:', { grades: grades?.length || 0, teachers: teachers?.length || 0 });
        
        // Populate grade dropdowns
        const gradeSelects = ['gradeFilter', 'newLearnerGrade', 'groupGrade'];
        gradeSelects.forEach(selectId => {
            const select = document.getElementById(selectId);
            if (select) {
                const currentValue = select.value;
                select.innerHTML = selectId.includes('Filter') ? 
                    '<option value="">All Grades</option>' : 
                    '<option value="">Select Grade</option>';
                
                cachedData.grades.forEach(grade => {
                    select.innerHTML += `<option value="${grade.id}">${grade.name}</option>`;
                });
                select.value = currentValue;
            }
        });
        
        // Populate teacher dropdowns
        const teacherSelects = ['teacherFilter', 'newLearnerTeacher', 'groupTeacher'];
        teacherSelects.forEach(selectId => {
            const select = document.getElementById(selectId);
            if (select) {
                const currentValue = select.value;
                select.innerHTML = selectId.includes('Filter') ? 
                    '<option value="">All Teachers</option>' : 
                    '<option value="">Select Teacher</option>';
                
                cachedData.teachers.forEach(teacher => {
                    const name = teacher.name || `${teacher.firstName} ${teacher.lastName}`;
                    select.innerHTML += `<option value="${teacher.id}">${name}</option>`;
                });
                select.value = currentValue;
            }
        });
        
    } catch (error) {
        console.error('Error loading form data:', error);
    }
}

// Learners management
async function loadLearners(searchParams = {}) {
    const content = document.getElementById('learnersContent');
    if (content) content.innerHTML = '<div class="loading">Loading learners...</div>';
    
    try {
        console.log('Loading learners with params:', searchParams);
        
        const params = new URLSearchParams();
        if (searchParams.search) params.append('search', searchParams.search);
        if (searchParams.grade) params.append('grade', searchParams.grade);
        if (searchParams.class) params.append('class', searchParams.class);
        if (searchParams.teacher) params.append('teacher', searchParams.teacher);
        if (searchParams.club) params.append('club', searchParams.club);
        
        const queryString = params.toString() ? `?${params.toString()}` : '';
        const learners = await apiCall(`/learners${queryString}`);
        
        cachedData.learners = learners || [];
        
        if (!learners || learners.length === 0) {
            if (content) content.innerHTML = '<div class="loading">No learners found. Add some learners to get started!</div>';
            return;
        }
        
        displayLearners(learners);
        console.log(`Loaded ${learners.length} learners`);
        
    } catch (error) {
        console.error('Error loading learners:', error);
        if (content) content.innerHTML = `<div class="error">Error loading learners: ${error.message}</div>`;
    }
}

function displayLearners(learners) {
    const content = document.getElementById('learnersContent');
    if (!content) return;
    
    if (!learners || learners.length === 0) {
        content.innerHTML = '<div class="loading">No learners to display</div>';
        return;
    }
    
    let html = '<div class="data-grid">';
    learners.forEach(learner => {
        const name = learner.name || `${learner.firstName || ''} ${learner.lastName || ''}`.trim();
        const clubColor = getClubColor(learner.currentClub || 'No Club');
        
        html += `
            <div class="data-card">
                <div class="card-header">
                    <div class="card-title">${name || 'Unnamed Learner'}</div>
                    <div class="actions">
                        <button class="btn btn-success btn-sm" onclick="showQuickMeritAssign(${learner.id}, '${name.replace(/'/g, "\\'")}')">
                            Award Merit
                        </button>
                        <button class="btn btn-info btn-sm" onclick="viewStudentMerits(${learner.id})">
                            View Merits
                        </button>
                        <button class="btn btn-danger btn-sm" onclick="deleteLearner(${learner.id}, '${name.replace(/'/g, "\\'")}')">
                            Delete
                        </button>
                    </div>
                </div>
                <div class="card-details">
                    <div><strong>Grade:</strong> ${learner.grade || 'No Grade'}</div>
                    <div><strong>Class:</strong> ${learner.class || 'No Class'}</div>
                    <div><strong>Teacher:</strong> ${learner.teacher || 'No Teacher'}</div>
                    <div><strong>Total Merits:</strong> <span class="points-badge">${learner.totalMerits || 0}</span></div>
                    <div><strong>Club:</strong> <span style="color: ${clubColor}; font-weight: bold;">${learner.currentClub || 'No Club'}</span></div>
                </div>
                
                <!-- Quick Merit Assignment Section -->
                <div id="quickMerit_${learner.id}" class="quick-merit-section" style="display: none;">
                    <div class="quick-merit-header">
                        <h4>Award Merit to ${name}</h4>
                        <button class="btn-close" onclick="hideQuickMerit(${learner.id})">&times;</button>
                    </div>
                    
                    <div class="quick-merit-form">
                        <div class="form-group">
                            <label>Merit Code:</label>
                            <select id="quickMeritCode_${learner.id}" class="form-control" onchange="updateMeritDescription(${learner.id})">
                                <option value="">Select merit code...</option>
                            </select>
                            <div class="merit-description" id="meritDescription_${learner.id}"></div>
                        </div>
                        
                        <div class="quick-merit-actions">
                            <button class="btn btn-primary" onclick="assignQuickMerit(${learner.id})">
                                Assign Merit (+1 point)
                            </button>
                            <button class="btn btn-secondary" onclick="hideQuickMerit(${learner.id})">
                                Cancel
                            </button>
                        </div>
                        
                        <div id="quickMeritMessage_${learner.id}" class="message-area"></div>
                    </div>
                </div>
            </div>
        `;
    });
    html += '</div>';
    
    content.innerHTML = html;
}

// View student merits
async function viewStudentMerits(studentId) {
    try {
        const data = await apiCall(`/student/${studentId}/merits`);
        
        let html = `
            <div class="modal-content-wide">
                <div class="modal-header">
                    <h3>Merit History - ${data.student.firstName} ${data.student.lastName}</h3>
                    <button class="btn-close" onclick="closeModal('studentMeritsModal')">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="student-summary">
                        <div class="summary-item">
                            <strong>Total Merits:</strong> ${data.totalMerits}
                        </div>
                        <div class="summary-item">
                            <strong>Current Club:</strong> 
                            <span style="color: ${getClubColor(data.currentClub)}; font-weight: bold;">
                                ${data.currentClub}
                            </span>
                        </div>
                    </div>
                    
                    <h4>Merit Breakdown:</h4>
                    <div class="merit-breakdown">
        `;
        
        if (data.merits && data.merits.length > 0) {
            data.merits.forEach(merit => {
                html += `
                    <div class="merit-item">
                        <div class="merit-code">${merit.MeritCode}</div>
                        <div class="merit-details">
                            <div class="merit-title">${merit.Description}</div>
                            <div class="merit-category">${merit.Category}</div>
                        </div>
                        <div class="merit-count">×${merit.Count}</div>
                    </div>
                `;
            });
        } else {
            html += '<div class="no-merits">No merits earned yet</div>';
        }
        
        html += `
                    </div>
                </div>
            </div>
        `;
        
        const modal = document.getElementById('studentMeritsModal');
        if (!modal) {
            const modalEl = document.createElement('div');
            modalEl.id = 'studentMeritsModal';
            modalEl.className = 'modal';
            modalEl.innerHTML = html;
            document.body.appendChild(modalEl);
        } else {
            modal.innerHTML = html;
        }
        
        showModal('studentMeritsModal');
        
    } catch (error) {
        console.error('Error loading student merits:', error);
        alert('Error loading student merits: ' + error.message);
    }
}

// Merit codes functionality
async function loadMeritCodes() {
    const content = document.getElementById('meritCodesContent');
    if (content) content.innerHTML = '<div class="loading">Loading merit codes...</div>';
    
    try {
        const meritCodes = await apiCall('/merit-codes');
        cachedData.meritCodes = meritCodes || [];
        
        displayMeritCodes(meritCodes);
        
        // Load categories for filter
        const categories = await apiCall('/merit-categories');
        const categoryFilter = document.getElementById('categoryFilter');
        if (categoryFilter && categories) {
            const currentValue = categoryFilter.value;
            categoryFilter.innerHTML = '<option value="">All Categories</option>';
            categories.forEach(category => {
                categoryFilter.innerHTML += `<option value="${category}">${category}</option>`;
            });
            categoryFilter.value = currentValue;
        }
        
    } catch (error) {
        console.error('Error loading merit codes:', error);
        if (content) content.innerHTML = `<div class="error">Error loading merit codes: ${error.message}</div>`;
    }
}

function displayMeritCodes(meritCodes) {
    const content = document.getElementById('meritCodesContent');
    if (!content) return;
    
    if (!meritCodes || meritCodes.length === 0) {
        content.innerHTML = '<div class="loading">No merit codes found</div>';
        return;
    }
    
    // Group by category
    const groupedCodes = {};
    meritCodes.forEach(code => {
        if (!groupedCodes[code.Category]) {
            groupedCodes[code.Category] = [];
        }
        groupedCodes[code.Category].push(code);
    });
    
    let html = '';
    Object.keys(groupedCodes).sort().forEach(category => {
        html += `
            <div class="merit-category-section">
                <h3 class="category-title">${category}</h3>
                <div class="merit-codes-grid">
        `;
        
        groupedCodes[category].forEach(code => {
            html += `
                <div class="merit-code-card" onclick="selectMeritCodeForGroup(${code.MeritCode})">
                    <div class="merit-code-number">${code.MeritCode}</div>
                    <div class="merit-code-description">${code.Description}</div>
                    <div class="merit-code-value">+1 point</div>
                </div>
            `;
        });
        
        html += '</div></div>';
    });
    
    content.innerHTML = html;
}

function filterMeritCodes() {
    const category = document.getElementById('categoryFilter')?.value || '';
    const searchTerm = document.getElementById('meritSearch')?.value.toLowerCase() || '';
    
    let filteredCodes = cachedData.meritCodes;
    
    if (category) {
        filteredCodes = filteredCodes.filter(code => code.Category === category);
    }
    
    if (searchTerm) {
        filteredCodes = filteredCodes.filter(code => 
            code.Description.toLowerCase().includes(searchTerm) ||
            code.MeritCode.toString().includes(searchTerm)
        );
    }
    
    displayMeritCodes(filteredCodes);
}

// Group merit assignment
function selectMeritCodeForGroup(meritCode) {
    document.getElementById('groupMeritCode').value = meritCode;
    showModal('groupMeritModal');
    loadGroupMeritData();
}

async function loadGroupMeritData() {
    const gradeId = document.getElementById('groupGrade')?.value;
    
    if (!gradeId) return;
    
    try {
        const students = await apiCall(`/learners/by-grade/${gradeId}`);
        const studentList = document.getElementById('groupStudentList');
        
        if (studentList) {
            let html = '';
            students.forEach(student => {
                html += `
                    <label class="student-checkbox">
                        <input type="checkbox" value="${student.id}" checked>
                        ${student.name} (${student.classNR || 'No Class'}) - ${student.totalMerits} merits
                    </label>
                `;
            });
            studentList.innerHTML = html;
        }
        
    } catch (error) {
        console.error('Error loading group students:', error);
    }
}

async function assignGroupMerit() {
    const meritCode = document.getElementById('groupMeritCode')?.value;
    const teacherId = document.getElementById('groupTeacher')?.value;
    const messageEl = document.getElementById('groupMeritMessage');
    
    if (!meritCode) {
        if (messageEl) messageEl.innerHTML = '<div class="error">Please select a merit code</div>';
        return;
    }
    
    const selectedStudents = Array.from(document.querySelectorAll('#groupStudentList input:checked'))
        .map(cb => parseInt(cb.value));
    
    if (selectedStudents.length === 0) {
        if (messageEl) messageEl.innerHTML = '<div class="error">Please select at least one student</div>';
        return;
    }
    
    try {
        if (messageEl) messageEl.innerHTML = '<div class="loading">Assigning merits...</div>';
        
        const result = await apiCall('/assign-group-merit', {
            method: 'POST',
            body: JSON.stringify({
                merit_code: parseInt(meritCode),
                students: selectedStudents,
                teacher_id: teacherId ? parseInt(teacherId) : null
            })
        });
        
        if (result.success) {
            if (messageEl) {
                messageEl.innerHTML = `
                    <div class="success">
                        Successfully assigned merit ${meritCode} to ${result.results.assigned} students!
                        ${result.results.errors > 0 ? `<br>Errors: ${result.results.errors}` : ''}
                    </div>
                `;
            }
            
            setTimeout(() => {
                closeModal('groupMeritModal');
                refreshDashboardData();
            }, 2000);
        } else {
            if (messageEl) messageEl.innerHTML = `<div class="error">${result.error}</div>`;
        }
        
    } catch (error) {
        console.error('Error assigning group merit:', error);
        if (messageEl) messageEl.innerHTML = `<div class="error">Error: ${error.message}</div>`;
    }
}

// Quick merit functions (updated for merit codes)
async function showQuickMeritAssign(learnerID, learnerName) {
    console.log(`Showing quick merit assign for learner ${learnerID}: ${learnerName}`);
    
    const quickMeritSection = document.getElementById(`quickMerit_${learnerID}`);
    const messageEl = document.getElementById(`quickMeritMessage_${learnerID}`);
    
    if (messageEl) messageEl.innerHTML = '<div class="loading">Loading merit codes...</div>';
    
    try {
        if (cachedData.meritCodes.length === 0) {
            const meritCodes = await apiCall('/merit-codes');
            cachedData.meritCodes = meritCodes || [];
        }
        
        if (cachedData.meritCodes.length === 0) {
            if (messageEl) {
                messageEl.innerHTML = `
                    <div class="error">
                        <strong>No merit codes found!</strong><br>
                        Please check the database setup.
                    </div>
                `;
            }
            quickMeritSection.style.display = 'block';
            return;
        }
        
        // Populate merit codes dropdown
        const meritCodeSelect = document.getElementById(`quickMeritCode_${learnerID}`);
        if (meritCodeSelect) {
            meritCodeSelect.innerHTML = '<option value="">Select merit code...</option>';
            
            // Group by category for better UX
            const categories = {};
            cachedData.meritCodes.forEach(code => {
                if (!categories[code.Category]) {
                    categories[code.Category] = [];
                }
                categories[code.Category].push(code);
            });
            
            Object.keys(categories).sort().forEach(category => {
                const optgroup = document.createElement('optgroup');
                optgroup.label = category;
                categories[category].forEach(code => {
                    const option = document.createElement('option');
                    option.value = code.MeritCode;
                    option.textContent = `${code.MeritCode} - ${code.Description}`;
                    optgroup.appendChild(option);
                });
                meritCodeSelect.appendChild(optgroup);
            });
        }
        
        if (messageEl) messageEl.innerHTML = '';
        quickMeritSection.style.display = 'block';
        quickMeritSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        
    } catch (error) {
        console.error('Error loading quick merit data:', error);
        if (messageEl) {
            messageEl.innerHTML = `<div class="error">Failed to load merit codes: ${error.message}</div>`;
        }
        quickMeritSection.style.display = 'block';
    }
}

function updateMeritDescription(learnerID) {
    const meritCodeSelect = document.getElementById(`quickMeritCode_${learnerID}`);
    const descriptionEl = document.getElementById(`meritDescription_${learnerID}`);
    
    if (meritCodeSelect && descriptionEl) {
        const selectedCode = meritCodeSelect.value;
        if (selectedCode) {
            const merit = cachedData.meritCodes.find(code => code.MeritCode == selectedCode);
            if (merit) {
                descriptionEl.innerHTML = `
                    <div class="merit-preview">
                        <strong>${merit.Category}:</strong> ${merit.Description}
                        <br><span class="points-preview">Will award: +1 merit point</span>
                    </div>
                `;
            }
        } else {
            descriptionEl.innerHTML = '';
        }
    }
}

async function assignQuickMerit(learnerID) {
    const meritCode = document.getElementById(`quickMeritCode_${learnerID}`)?.value || '';
    
    const messageEl = document.getElementById(`quickMeritMessage_${learnerID}`);
    const submitBtn = document.querySelector(`#quickMerit_${learnerID} .btn-primary`);
    
    if (!meritCode) {
        if (messageEl) messageEl.innerHTML = '<div class="error">Please select a merit code</div>';
        return;
    }
    
    try {
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = 'Assigning...';
        }
        
        if (messageEl) messageEl.innerHTML = '<div class="loading">Assigning merit...</div>';
        
        const result = await apiCall('/assign-merit', {
            method: 'POST',
            body: JSON.stringify({
                learner_id: parseInt(learnerID),
                merit_code: parseInt(meritCode),
                teacher_id: null
            })
        });
        
        if (result.success) {
            if (messageEl) {
                messageEl.innerHTML = `
                    <div class="success">
                        <div class="success-animation">✨</div>
                        <div>Merit ${meritCode} assigned successfully!</div>
                        <div class="points-awarded">+1 merit point</div>
                    </div>
                `;
            }
            
            updateLearnerDisplay(learnerID, result.updated);
            
            setTimeout(() => {
                hideQuickMerit(learnerID);
                refreshDashboardData();
            }, 2000);
            
        } else {
            if (messageEl) {
                messageEl.innerHTML = `<div class="error">${result.message || result.error || 'Failed to assign merit'}</div>`;
            }
        }
    } catch (error) {
        console.error('Error assigning quick merit:', error);
        if (messageEl) {
            messageEl.innerHTML = `<div class="error">Error: ${error.message}</div>`;
        }
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Assign Merit (+1 point)';
        }
    }
}

function updateLearnerDisplay(learnerID, updatedData) {
    const learnerCard = document.querySelector(`#quickMerit_${learnerID}`).closest('.data-card');
    const pointsBadge = learnerCard.querySelector('.points-badge');
    const clubDisplay = learnerCard.querySelector('.card-details > div:last-child span');
    
    if (pointsBadge) {
        pointsBadge.style.transform = 'scale(1.3)';
        pointsBadge.style.transition = 'transform 0.3s ease';
        pointsBadge.style.background = '#4CAF50';
        pointsBadge.style.color = 'white';
        
        setTimeout(() => {
            pointsBadge.textContent = updatedData.totalMerits;
            pointsBadge.style.transform = 'scale(1)';
            
            setTimeout(() => {
                pointsBadge.style.background = '';
                pointsBadge.style.color = '';
            }, 1000);
        }, 150);
    }
    
    if (clubDisplay && updatedData.currentClub) {
        clubDisplay.textContent = updatedData.currentClub;
        clubDisplay.style.color = getClubColor(updatedData.currentClub);
        clubDisplay.style.fontWeight = 'bold';
        
        // Flash animation for club change
        if (updatedData.currentClub !== 'No Club') {
            clubDisplay.style.animation = 'flash 1s ease-in-out';
        }
    }
}

function hideQuickMerit(learnerID) {
    const quickMeritSection = document.getElementById(`quickMerit_${learnerID}`);
    const messageEl = document.getElementById(`quickMeritMessage_${learnerID}`);
    
    if (quickMeritSection) quickMeritSection.style.display = 'none';
    
    // Clear form
    const formElements = [
        `quickMeritCode_${learnerID}`
    ];
    
    formElements.forEach(id => {
        const element = document.getElementById(id);
        if (element) element.value = '';
    });
    
    const descriptionEl = document.getElementById(`meritDescription_${learnerID}`);
    if (descriptionEl) descriptionEl.innerHTML = '';
    
    if (messageEl) messageEl.innerHTML = '';
}

// Filter functions
function filterLearners() {
    const searchParams = {
        search: document.getElementById('learnerSearch')?.value || '',
        grade: document.getElementById('gradeFilter')?.value || '',
        class: document.getElementById('classFilter')?.value || '',
        teacher: document.getElementById('teacherFilter')?.value || '',
        club: document.getElementById('clubFilter')?.value || ''
    };
    
    loadLearners(searchParams);
}

function clearFilters() {
    const filterIds = ['learnerSearch', 'gradeFilter', 'classFilter', 'teacherFilter', 'clubFilter'];
    filterIds.forEach(id => {
        const element = document.getElementById(id);
        if (element) element.value = '';
    });
    loadLearners();
}

// Add/Delete learner functions
async function addLearner() {
    const firstName = document.getElementById('newLearnerFirstName')?.value.trim() || '';
    const lastName = document.getElementById('newLearnerLastName')?.value.trim() || '';
    const gradeID = document.getElementById('newLearnerGrade')?.value || '';
    const classNR = document.getElementById('newLearnerClass')?.value.trim() || '';
    const teacherID = document.getElementById('newLearnerTeacher')?.value || '';
    
    const messageEl = document.getElementById('learnerFormMessage');
    
    if (!firstName || !lastName) {
        if (messageEl) messageEl.innerHTML = '<div class="error">First name and last name are required</div>';
        return;
    }
    
    try {
        if (messageEl) messageEl.innerHTML = '<div class="loading">Adding learner...</div>';
        
        const result = await apiCall('/learners', {
            method: 'POST',
            body: JSON.stringify({
                firstName,
                lastName,
                gradeID: gradeID || null,
                classNR: classNR || null,
                teacherID: teacherID || null
            })
        });
        
        if (result.success) {
            if (messageEl) messageEl.innerHTML = '<div class="success">Learner added successfully!</div>';
            clearLearnerForm();
            loadLearners();
            
            setTimeout(() => {
                if (messageEl) messageEl.innerHTML = '';
            }, 3000);
        } else {
            if (messageEl) messageEl.innerHTML = `<div class="error">${result.message || 'Failed to add learner'}</div>`;
        }
    } catch (error) {
        console.error('Error adding learner:', error);
        if (messageEl) messageEl.innerHTML = `<div class="error">Error: ${error.message}</div>`;
    }
}

async function deleteLearner(id, name) {
    if (!confirm(`Are you sure you want to delete learner "${name}"? This will also delete all their merits.`)) {
        return;
    }
    
    try {
        const result = await apiCall(`/learners/${id}`, {
            method: 'DELETE'
        });
        
        if (result.success) {
            console.log(`Learner ${name} deleted successfully`);
            loadLearners();
        } else {
            alert(`Failed to delete learner: ${result.message || 'Unknown error'}`);
        }
    } catch (error) {
        console.error('Error deleting learner:', error);
        alert(`Error deleting learner: ${error.message}`);
    }
}

// Teachers management
async function loadTeachers() {
    const content = document.getElementById('teachersContent');
    if (content) content.innerHTML = '<div class="loading">Loading teachers...</div>';
    
    try {
        const teachers = await apiCall('/teachers');
        cachedData.teachers = teachers || [];
        
        if (!teachers || teachers.length === 0) {
            if (content) content.innerHTML = '<div class="loading">No teachers found. Add some teachers to get started!</div>';
            return;
        }
        
        displayTeachers(teachers);
        console.log(`Loaded ${teachers.length} teachers`);
        
    } catch (error) {
        console.error('Error loading teachers:', error);
        if (content) content.innerHTML = `<div class="error">Error loading teachers: ${error.message}</div>`;
    }
}

function displayTeachers(teachers) {
    const content = document.getElementById('teachersContent');
    if (!content) return;
    
    if (!teachers || teachers.length === 0) {
        content.innerHTML = '<div class="loading">No teachers to display</div>';
        return;
    }
    
    let html = '<div class="data-grid">';
    teachers.forEach(teacher => {
        const name = teacher.name || `${teacher.firstName || ''} ${teacher.lastName || ''}`.trim();
        html += `
            <div class="data-card">
                <div class="card-header">
                    <div class="card-title">${name || 'Unnamed Teacher'}</div>
                    <div class="actions">
                        <button class="btn btn-danger btn-sm" onclick="deleteTeacher(${teacher.id}, '${name.replace(/'/g, "\\'")}')">Delete</button>
                    </div>
                </div>
                <div class="card-details">
                    <div><strong>ID:</strong> ${teacher.id}</div>
                    <div><strong>Full Name:</strong> ${name}</div>
                </div>
            </div>
        `;
    });
    html += '</div>';
    
    content.innerHTML = html;
}

// Leaderboard
async function loadLeaderboard() {
    const content = document.getElementById('leaderboardContent');
    if (content) content.innerHTML = '<div class="loading">Loading leaderboard...</div>';
    
    try {
        const limit = document.getElementById('limitFilter')?.value || 20;
        const club = document.getElementById('clubLeaderboardFilter')?.value || '';
        
        const params = new URLSearchParams();
        params.append('limit', limit);
        if (club) params.append('club', club);
        
        const leaderboard = await apiCall(`/leaderboard?${params.toString()}`);
        
        if (!leaderboard || leaderboard.length === 0) {
            if (content) content.innerHTML = '<div class="loading">No leaderboard data available</div>';
            return;
        }
        
        displayLeaderboard(leaderboard);
        console.log(`Loaded leaderboard with ${leaderboard.length} entries`);
        
    } catch (error) {
        console.error('Error loading leaderboard:', error);
        if (content) content.innerHTML = `<div class="error">Error loading leaderboard: ${error.message}</div>`;
    }
}

function displayLeaderboard(leaderboard) {
    const content = document.getElementById('leaderboardContent');
    if (!content) return;
    
    let html = '<div class="leaderboard-list">';
    leaderboard.forEach((learner, index) => {
        const rank = index + 1;
        let rankClass = '';
        let rankIcon = '';
        
        if (rank === 1) {
            rankClass = 'rank-gold';
            rankIcon = '🥇';
        } else if (rank === 2) {
            rankClass = 'rank-silver';
            rankIcon = '🥈';
        } else if (rank === 3) {
            rankClass = 'rank-bronze';
            rankIcon = '🥉';
        }
        
        const clubColor = getClubColor(learner.currentClub || 'No Club');
        
        html += `
            <div class="leaderboard-item ${rankClass}">
                <div class="rank-section">
                    <div class="rank-number">${rankIcon || `#${rank}`}</div>
                </div>
                <div class="learner-info">
                    <div class="learner-name">${learner.name || 'Unknown'}</div>
                    <div class="learner-details">
                        ${learner.grade || 'No Grade'} • ${learner.class || 'No Class'} • ${learner.teacher || 'No Teacher'}
                    </div>
                    <div class="learner-club" style="color: ${clubColor};">
                        ${learner.currentClub || 'No Club'}
                    </div>
                </div>
                <div class="points-section">
                    <div class="total-points">${learner.totalMerits || 0}</div>
                    <div class="points-label">merits</div>
                </div>
            </div>
        `;
    });
    html += '</div>';
    
    content.innerHTML = html;
}

// Recent merits
async function loadMerits() {
    const content = document.getElementById('meritsContent');
    if (content) content.innerHTML = '<div class="loading">Loading recent merit activity...</div>';
    
    try {
        const merits = await apiCall('/recent-merits?limit=20');
        
        if (!merits || merits.length === 0) {
            if (content) content.innerHTML = '<div class="loading">No recent merit activity found</div>';
            return;
        }
        
        displayMerits(merits);
        console.log(`Loaded ${merits.length} recent merit activities`);
        
    } catch (error) {
        console.error('Error loading merits:', error);
        if (content) content.innerHTML = `<div class="error">Error loading merits: ${error.message}</div>`;
    }
}

function displayMerits(merits) {
    const content = document.getElementById('meritsContent');
    if (!content) return;
    
    let html = '<div class="merit-activity-list">';
    merits.forEach(merit => {
        const date = merit.dateAwarded ? new Date(merit.dateAwarded).toLocaleDateString() : 'Unknown';
        html += `
            <div class="merit-activity-item">
                <div class="merit-info">
                    <div class="merit-learner">${merit.learnerName || 'Unknown Learner'}</div>
                    <div class="merit-details">
                        <span class="merit-code">Merit ${merit.MeritCode}</span>
                        <span class="merit-description">${merit.meritDescription}</span>
                    </div>
                    <div class="merit-meta">
                        <span class="merit-category">${merit.meritCategory}</span> • 
                        <span class="merit-date">${date}</span>
                    </div>
                </div>
                <div class="merit-count">
                    <div class="count-badge">×${merit.Count}</div>
                    <div class="total-points">+${merit.Count} pts</div>
                </div>
            </div>
        `;
    });
    html += '</div>';
    
    content.innerHTML = html;
}

// Modal and form functions
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        modal.classList.add('show');
        
        // Handle click outside to close
        modal.onclick = function(event) {
            if (event.target === modal) {
                closeModal(modalId);
            }
        };
        
        // Handle escape key
        const escapeHandler = function(event) {
            if (event.key === 'Escape') {
                closeModal(modalId);
                document.removeEventListener('keydown', escapeHandler);
            }
        };
        document.addEventListener('keydown', escapeHandler);
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('hide');
        setTimeout(() => {
            modal.style.display = 'none';
            modal.classList.remove('show', 'hide');
            modal.onclick = null;
        }, 300);
    }
}

function clearLearnerForm() {
    const formIds = ['newLearnerFirstName', 'newLearnerLastName', 'newLearnerGrade', 'newLearnerClass', 'newLearnerTeacher'];
    formIds.forEach(id => {
        const element = document.getElementById(id);
        if (element) element.value = '';
    });
    const messageEl = document.getElementById('learnerFormMessage');
    if (messageEl) messageEl.innerHTML = '';
}

// Debug information
async function loadDebugInfo() {
    const content = document.getElementById('debugContent');
    if (content) content.innerHTML = '<div class="loading">Loading debug information...</div>';
    
    try {
        const debugData = await apiCall('/debug/data-check');
        
        let html = '<div class="debug-info">';
        
        html += `
            <div class="debug-section">
                <h4>Database Status</h4>
                <div class="debug-details">
                    <div><strong>Can Assign Merits:</strong> ${debugData.canAssignMerits ? '✅ Yes' : '❌ No'}</div>
                </div>
            </div>
            
            <div class="debug-section">
                <h4>Database Tables</h4>
                <div class="debug-details">
        `;
        
        Object.entries(debugData.data).forEach(([table, count]) => {
            html += `<div><strong>${table}:</strong> ${count} records</div>`;
        });
        
        html += '</div></div>';
        
        if (debugData.warnings && debugData.warnings.length > 0) {
            html += `
                <div class="debug-section">
                    <h4>Warnings</h4>
                    <div class="debug-warnings">
            `;
            debugData.warnings.forEach(warning => {
                html += `<div class="warning">⚠️ ${warning}</div>`;
            });
            html += '</div></div>';
        }
        
        html += `
            <div class="debug-section">
                <h4>Frontend Cache</h4>
                <div class="debug-details">
                    <div><strong>Learners:</strong> ${cachedData.learners.length}</div>
                    <div><strong>Teachers:</strong> ${cachedData.teachers.length}</div>
                    <div><strong>Grades:</strong> ${cachedData.grades.length}</div>
                    <div><strong>Merit Codes:</strong> ${cachedData.meritCodes.length}</div>
                </div>
            </div>
        `;
        
        html += '</div>';
        if (content) content.innerHTML = html;
        
    } catch (error) {
        console.error('Error loading debug info:', error);
        if (content) content.innerHTML = `<div class="error">Error loading debug info: ${error.message}</div>`;
    }
}

// Data refresh function
async function refreshDashboardData() {
    try {
        await loadDashboardStats();
        
        // Refresh active tab data
        const activeTab = document.querySelector('.tab-content.active');
        if (activeTab) {
            switch (activeTab.id) {
                case 'leaderboard':
                    await loadLeaderboard();
                    break;
                case 'assign-merits':
                    await loadMerits();
                    break;
                case 'learners':
                    await loadLearners();
                    break;
            }
        }
    } catch (error) {
        console.error('Error refreshing data:', error);
    }
}

// Initialize application
function initializeApp() {
    console.log('Initializing Silvies Club Dashboard...');
    
    // Inject quick merit styles
    injectQuickMeritStyles();
    
    // Initial checks and loads
    checkConnection();
    loadDashboardStats();
    
    // Set up periodic connection check
    setInterval(checkConnection, 30000);
    
    // Set up keyboard shortcuts
    document.addEventListener('keydown', function(event) {
        // Alt + number for tabs
        if (event.altKey && event.key >= '1' && event.key <= '6') {
            const tabIndex = parseInt(event.key) - 1;
            const tabs = ['dashboard', 'learners', 'teachers', 'leaderboard', 'assign-merits', 'merit-codes', 'debug'];
            if (tabs[tabIndex]) {
                showTab(tabs[tabIndex]);
                event.preventDefault();
            }
        }
        
        // Escape to close modals
        if (event.key === 'Escape') {
            const openModal = document.querySelector('.modal[style*="block"]');
            if (openModal) {
                closeModal(openModal.id);
                event.preventDefault();
            }
        }
    });
    
    console.log('Application initialized successfully');
}

// Inject CSS styles for the simplified merit system
function injectQuickMeritStyles() {
    if (document.getElementById('merit-system-styles')) return;
    
    const styleElement = document.createElement('style');
    styleElement.id = 'merit-system-styles';
    styleElement.innerHTML = `
        /* Quick Merit Section Styles */
        .quick-merit-section {
            margin-top: 15px;
            padding: 15px;
            border: 2px solid #e0e0e0;
            border-radius: 8px;
            background: #f8f9fa;
            animation: slideDown 0.3s ease;
        }

        .quick-merit-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
            padding-bottom: 10px;
            border-bottom: 1px solid #dee2e6;
        }

        .quick-merit-header h4 {
            margin: 0;
            color: #333;
        }

        .merit-preview {
            background: #e3f2fd;
            border: 1px solid #2196f3;
            border-radius: 4px;
            padding: 10px;
            margin-top: 8px;
        }

        .points-preview {
            color: #1976d2;
            font-weight: 600;
            margin-top: 5px;
        }

        .merit-description {
            margin-top: 8px;
        }

        .quick-merit-actions {
            display: flex;
            gap: 10px;
            margin-top: 15px;
        }

        .quick-merit-actions .btn {
            flex: 1;
        }

        /* Merit Codes Display */
        .merit-category-section {
            margin-bottom: 30px;
        }

        .category-title {
            color: #333;
            border-bottom: 2px solid #2196f3;
            padding-bottom: 8px;
            margin-bottom: 15px;
        }

        .merit-codes-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
            gap: 15px;
        }

        .merit-code-card {
            border: 1px solid #e0e0e0;
            border-radius: 8px;
            padding: 15px;
            background: white;
            cursor: pointer;
            transition: all 0.2s ease;
        }

        .merit-code-card:hover {
            border-color: #2196f3;
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(33, 150, 243, 0.15);
        }

        .merit-code-number {
            font-size: 1.2rem;
            font-weight: bold;
            color: #2196f3;
            margin-bottom: 8px;
        }

        .merit-code-description {
            color: #555;
            margin-bottom: 8px;
            line-height: 1.4;
        }

        .merit-code-value {
            color: #4CAF50;
            font-weight: 600;
        }

        /* Leaderboard Styles */
        .leaderboard-list {
            space-y: 10px;
        }

        .leaderboard-item {
            display: flex;
            align-items: center;
            padding: 15px;
            background: white;
            border: 1px solid #e0e0e0;
            border-radius: 8px;
            margin-bottom: 10px;
        }

        .rank-section {
            margin-right: 20px;
            text-align: center;
        }

        .rank-number {
            font-size: 1.5rem;
            font-weight: bold;
        }

        .rank-gold { border-left: 4px solid #ffd700; }
        .rank-silver { border-left: 4px solid #c0c0c0; }
        .rank-bronze { border-left: 4px solid #cd7f32; }

        .learner-info {
            flex: 1;
        }

        .learner-name {
            font-size: 1.1rem;
            font-weight: bold;
            margin-bottom: 4px;
        }

        .learner-details {
            color: #666;
            font-size: 0.9rem;
            margin-bottom: 4px;
        }

        .learner-club {
            font-weight: 600;
            font-size: 0.9rem;
        }

        .points-section {
            text-align: center;
        }

        .total-points {
            font-size: 1.3rem;
            font-weight: bold;
            color: #4CAF50;
        }

        .points-label {
            color: #666;
            font-size: 0.8rem;
        }

        /* Merit Activity Styles */
        .merit-activity-list {
            space-y: 10px;
        }

        .merit-activity-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 12px;
            background: white;
            border: 1px solid #e0e0e0;
            border-radius: 6px;
            margin-bottom: 8px;
        }

        .merit-info {
            flex: 1;
        }

        .merit-learner {
            font-weight: bold;
            margin-bottom: 4px;
        }

        .merit-details {
            margin-bottom: 4px;
        }

        .merit-code {
            background: #e3f2fd;
            color: #1976d2;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 0.8rem;
            font-weight: 600;
        }

        .merit-description {
            margin-left: 8px;
            color: #555;
        }

        .merit-meta {
            color: #666;
            font-size: 0.8rem;
        }

        .merit-category {
            font-weight: 600;
        }

        .merit-count {
            text-align: center;
        }

        .count-badge {
            background: #4CAF50;
            color: white;
            padding: 4px 8px;
            border-radius: 12px;
            font-weight: 600;
            font-size: 0.9rem;
        }

        .total-points {
            color: #4CAF50;
            font-weight: 600;
            font-size: 0.8rem;
            margin-top: 2px;
        }

        /* Animations */
        @keyframes slideDown {
            from {
                opacity: 0;
                max-height: 0;
                transform: translateY(-10px);
            }
            to {
                opacity: 1;
                max-height: 500px;
                transform: translateY(0);
            }
        }

        @keyframes flash {
            0%, 100% { background-color: transparent; }
            50% { background-color: #4CAF50; color: white; }
        }

        /* Button styles */
        .btn-sm {
            padding: 4px 8px;
            font-size: 0.8rem;
        }

        .btn-success {
            background-color: #28a745;
            border-color: #28a745;
            color: white;
        }

        .btn-success:hover {
            background-color: #218838;
            border-color: #1e7e34;
        }

        .btn-info {
            background-color: #17a2b8;
            border-color: #17a2b8;
            color: white;
        }

        .btn-info:hover {
            background-color: #138496;
            border-color: #117a8b;
        }
    `;
    document.head.appendChild(styleElement);
}

// Start the application
document.addEventListener('DOMContentLoaded', initializeApp);

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

console.log('Silvies Club Dashboard JavaScript loaded successfully');