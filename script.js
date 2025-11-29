const SHEET_ID = '18MB1Ujg7J2R9Bu4teLmWjH1NmQUYzaGpnowJBKLzDvU';
const GID = '2070805143';
let allFeedback = [];
const LOCATIONS = ["Mess", "Canteen (Mahanadi)", "Canteen (Rushikulya)"];
let activeLocation = LOCATIONS[0]; // Set default active location

// Utility function to sanitize location for use in IDs
function sanitizeLocation(location) {
    return location.replace(/[^a-zA-Z0-9-]/g, '');
}

async function loadFeedback() {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${GID}`;
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(csvUrl)}`;

    // Hide main loading state when tab structure is introduced
    document.getElementById('loading').style.display = 'none';
    // Show loading in all tab-panes
    LOCATIONS.forEach(loc => {
        const tabPane = document.getElementById(`tab-${loc}`);
        if (tabPane) {
            tabPane.innerHTML = '<div class="loading">Loading feedback for ' + loc + '...</div>';
        }
    });


    try {
        const response = await fetch(proxyUrl);
        if (!response.ok) throw new Error('Failed to fetch data from Google Sheets. Make sure the sheet is publicly accessible.');

        const csvText = await response.text();

        Papa.parse(csvText, {
            header: true,
            skipEmptyLines: true,
            complete: function(results) {
                if (!results.data || results.data.length === 0) {
                    showError('No data found in the sheet');
                    return;
                }

                // Filter out empty rows and map to our format
                allFeedback = results.data
                    .filter(row => {
                        const hasData = row['Rate Food'] && row['Rate Food'].trim() !== '';
                        return hasData;
                    })
                    .map(row => ({
                        timestamp: row['Timestamp'] || '',
                        location: row['Feedback on'] || '', // Used for tab filtering
                        meal: row['Meal-extract'] || '',
                        rating: parseInt(row['Rate Food']) || 0,
                        date: row['Date-extract'] || '',
                        feedback: row['Feedback'] || ''
                    }));

                if (allFeedback.length === 0) {
                    showError('No valid feedback entries found');
                    return;
                }

                // Process data for all locations and display
                LOCATIONS.forEach(loc => {
                    const locationData = allFeedback.filter(f => f.location === loc);

                    // Re-insert the original filter/stats structure into the tab pane
                    const tabPane = document.getElementById(`tab-${loc}`);
                    const sanitizedLoc = sanitizeLocation(loc);

                    tabPane.innerHTML = `
                        <div id="stats-${sanitizedLoc}" class="stats" style="display: none;"></div>
                        <div id="filters-${sanitizedLoc}" class="filters" style="display: none;">
                            <div class="filter-group">
                                <label for="filterMeal-${sanitizedLoc}">Meal:</label>
                                <select id="filterMeal-${sanitizedLoc}" onchange="applyFilters()">
                                    <option value="all">All Meals</option>
                                    <option value="Breakfast">Breakfast</option>
                                    <option value="Lunch">Lunch</option>
                                    <option value="Dinner">Dinner</option>
                                </select>
                            </div>
                            <div class="filter-group">
                                <label for="filterRating-${sanitizedLoc}">Rating:</label>
                                <select id="filterRating-${sanitizedLoc}" onchange="applyFilters()">
                                    <option value="all">All Ratings</option>
                                    <option value="5">5 Stars</option>
                                    <option value="4">4 Stars</option>
                                    <option value="3">3 Stars</option>
                                    <option value="2">2 Stars</option>
                                    <option value="1">1 Star</option>
                                </select>
                            </div>
                            <div class="filter-group">
                                <label for="sortBy-${sanitizedLoc}">Sort by:</label>
                                <select id="sortBy-${sanitizedLoc}" onchange="applyFilters()">
                                    <option value="newest">Newest First</option>
                                    <option value="oldest">Oldest First</option>
                                    <option value="highest">Highest Rating</option>
                                    <option value="lowest">Lowest Rating</option>
                                </select>
                            </div>
                        </div>
                        <div id="feedbackContainer-${sanitizedLoc}" class="feedback-grid"></div>
                    `;

                    displayStats(locationData, loc);
                    document.getElementById(`stats-${sanitizedLoc}`).style.display = 'grid';
                    document.getElementById(`filters-${sanitizedLoc}`).style.display = 'flex';
                });

                // After re-rendering all tab-panes, apply filters for the active tab
                applyFilters();

            },
            error: function(error) {
                showError('Error parsing data: ' + error.message);
            }
        });
    } catch (error) {
        showError(error.message);
    }
}

function switchTab(location) {
    activeLocation = location;
    const sanitizedLoc = sanitizeLocation(location);

    // Hide all tab panes
    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.remove('active');
    });

    // Deactivate all tab buttons
    document.querySelectorAll('.tab-button').forEach(button => {
        button.classList.remove('active');
    });

    // Activate the selected tab pane and button
    document.getElementById(`tab-${location}`).classList.add('active');
    document.querySelector(`.tab-button[data-location="${location}"]`).classList.add('active');

    // Apply filters for the newly active location
    applyFilters();
}


function displayStats(data, location) {
    const sanitizedLoc = sanitizeLocation(location);
    const statsContainer = document.getElementById(`stats-${sanitizedLoc}`);
    if (!statsContainer) return;

    const totalFeedback = data.length;

    const ratings = data.map(f => f.rating).filter(r => !isNaN(r) && r > 0);
    const avgRating = ratings.length > 0
        ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2)
        : 'N/A';

    const positiveCount = ratings.filter(r => r >= 4).length;
    const positivePercent = ratings.length > 0
        ? Math.round((positiveCount / ratings.length) * 100)
        : 0;

    statsContainer.innerHTML = `
        <div class="stat-card">
            <div class="stat-number">${totalFeedback}</div>
            <div class="stat-label">Total Responses</div>
        </div>
        <div class="stat-card">
            <div class="stat-number">${avgRating} ⭐</div>
            <div class="stat-label">Average Rating</div>
        </div>
        <div class="stat-card">
            <div class="stat-number">${positivePercent}%</div>
            <div class="stat-label">Positive Feedback</div>
        </div>
        <div class="stat-card">
            <div class="stat-number">${data.filter(f => f.feedback && f.feedback.trim() !== '').length}</div>
            <div class="stat-label">Comments</div>
        </div>
    `;
}

function applyFilters() {
    const currentLoc = activeLocation;
    const sanitizedLoc = sanitizeLocation(currentLoc);

    // Get filters from the active tab's specific elements
    const mealFilter = document.getElementById(`filterMeal-${sanitizedLoc}`).value;
    const ratingFilter = document.getElementById(`filterRating-${sanitizedLoc}`).value;
    const sortBy = document.getElementById(`sortBy-${sanitizedLoc}`).value;

    // 1. Filter by the active tab's location
    let filtered = allFeedback.filter(f => f.location === currentLoc);

    // 2. Apply other filters
    if (mealFilter !== 'all') {
        filtered = filtered.filter(f => f.meal === mealFilter);
    }

    if (ratingFilter !== 'all') {
        filtered = filtered.filter(f => f.rating === parseInt(ratingFilter));
    }

    // 3. Sort
    switch(sortBy) {
        case 'newest':
            filtered.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            break;
        case 'oldest':
            filtered.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
            break;
        case 'highest':
            filtered.sort((a, b) => b.rating - a.rating);
            break;
        case 'lowest':
            filtered.sort((a, b) => a.rating - b.rating);
            break;
    }

    displayFeedback(filtered, currentLoc);
}

function getStars(rating) {
    const fullStars = '⭐'.repeat(rating);
    const emptyStars = '☆'.repeat(5 - rating);
    return fullStars + emptyStars;
}

function getMealClass(meal) {
    if (!meal) return '';
    const mealLower = meal.toLowerCase();
    if (mealLower.includes('breakfast')) return 'meal-breakfast';
    if (mealLower.includes('lunch')) return 'meal-lunch';
    if (mealLower.includes('dinner')) return 'meal-dinner';
    return 'meal-breakfast';
}

function displayFeedback(data, location) {
    const sanitizedLoc = sanitizeLocation(location);
    const container = document.getElementById(`feedbackContainer-${sanitizedLoc}`);

    if (!container) return; // Guard clause

    if (data.length === 0) {
        container.innerHTML = '<div class="no-data">No feedback matches your filters</div>';
        return;
    }

    container.innerHTML = data.map(item => {
        const timestamp = item.timestamp ? new Date(item.timestamp).toLocaleString() : '';
        const stars = getStars(item.rating);
        const mealClass = getMealClass(item.meal);

        return `
            <div class="feedback-card">
                <div class="feedback-header">
                    <div class="rating-section">
                        <div class="stars">${stars}</div>
                        <div class="rating-number">${item.rating}/5</div>
                    </div>
                    <div class="timestamp">
                        ${timestamp ? timestamp.split(',')[0] : ''}<br>
                        ${timestamp ? timestamp.split(',')[1] : ''}
                    </div>
                </div>
                <div class="feedback-content">
                    ${item.meal ? `<span class="meal-badge ${mealClass}">${item.meal}</span>` : ''}
                    ${item.feedback ? `<div class="comment">"${item.feedback}"</div>` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function showError(message) {
    const errorDiv = document.getElementById('error');
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    document.getElementById('loading').style.display = 'none';
}

// Load feedback on page load
window.addEventListener('DOMContentLoaded', loadFeedback);

// Auto-refresh every 30 seconds
setInterval(loadFeedback, 30000);
