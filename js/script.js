const searchInput = document.getElementById("searchInput");

const resources = document.querySelectorAll(".resource-card");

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

    });

});