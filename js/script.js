const searchInput = document.getElementById("searchInput");

let resources = document.querySelectorAll(".resource-card");

const categoryButtons = document.querySelectorAll(".category-card");

const noResults = document.getElementById("noResults");

let selectedCategory = "All";

function filterResources() {

    const searchText = searchInput.value.toLowerCase();

    let visibleCount = 0;

    resources.forEach(resource => {

        const resourceText = resource.textContent.toLowerCase();

        const category = resource.dataset.category;

        const matchesSearch = resourceText.includes(searchText);

        const matchesCategory =
            selectedCategory === "All" ||
            category === selectedCategory;

        if (matchesSearch && matchesCategory) {

            resource.style.display = "flex";
            visibleCount++;

        } else {

            resource.style.display = "none";

        }

    });

    noResults.hidden = visibleCount !== 0;
}

// Search functionality

searchInput.addEventListener("input", filterResources);

// Category filtering

categoryButtons.forEach(button => {

    button.addEventListener("click", () => {

        const category = button.dataset.category;

        selectedCategory =
            selectedCategory === category ? "All" : category;

        filterResources();
        // Load resources from backend API
async function loadResources() {
    try {
        const response = await fetch("/api/resources");

        const data = await response.json();

        const resourceList = document.getElementById("resourceList");

        resourceList.innerHTML = data.map(resource => `
            <article class="resource-card" data-category="${resource.category}">
                <span class="resource-icon">📘</span>

                <div>
                    <h3>${resource.title}</h3>
                    <p>Semester ${resource.semester} • ${resource.format}</p>
                </div>

                <span class="tag">${resource.category}</span>
            </article>
        `).join("");

        // Update resource elements
        resources = document.querySelectorAll(".resource-card");

        // Apply current search and category filter
        filterResources();

    } catch (error) {
        console.error("Error loading resources:", error);
    }
}

// Run API
loadResources();

    });

});