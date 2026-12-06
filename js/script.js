const searchInput = document.getElementById("searchInput");
const resourceList = document.getElementById("resourceList");
const bookmarkList = document.getElementById("bookmarkList");
const noResults = document.getElementById("noResults");
const categoryButtons = document.querySelectorAll(".category-card");

let allResources = [];
let resources = [];
let selectedCategory = "All";

let bookmarkedIds = JSON.parse(
    localStorage.getItem("bookmarks") || "[]"
).map(String);

// SEARCH AND FILTER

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

    if (noResults) {
        noResults.hidden = visibleCount !== 0;
    }
}

// SEARCH EVENT

searchInput.addEventListener("input", filterResources);

// CATEGORY FILTER

categoryButtons.forEach(button => {
    button.addEventListener("click", () => {
        const category = button.dataset.category;

        selectedCategory =
            selectedCategory === category ? "All" : category;

        categoryButtons.forEach(btn => {
            btn.classList.toggle(
                "active",
                btn.dataset.category === selectedCategory
            );
        });

        filterResources();
    });
});

// LOAD RESOURCES FROM BACKEND

async function loadResources() {
    try {
        const response = await fetch("/api/resources");

        if (!response.ok) {
            throw new Error("Failed to fetch resources");
        }

        allResources = await response.json();

        resourceList.innerHTML = allResources.map(resource => `
            <article class="resource-card"
                data-category="${resource.category}">

                <span class="resource-icon">📘</span>

                <div>
                    <h3>${resource.title}</h3>
                    <p>
                        Semester ${resource.semester}
                        • ${resource.format}
                    </p>
                </div>

                <span class="tag">${resource.category}</span>

                <button class="bookmark-btn"
                    data-id="${resource.id}">
                    ${bookmarkedIds.includes(String(resource.id))
                        ? "★ Saved"
                        : "☆ Bookmark"}
                </button>

            </article>
        `).join("");

        resources = resourceList.querySelectorAll(".resource-card");

        filterResources();
        renderBookmarks();

    } catch (error) {
        console.error("Error loading resources:", error);
        resourceList.innerHTML =
            "<p>Unable to load resources. Please try again.</p>";
    }
}

// BOOKMARK BUTTONS

resourceList.addEventListener("click", event => {
    const button = event.target.closest(".bookmark-btn");

    if (!button) return;

    const id = String(button.dataset.id);

    if (bookmarkedIds.includes(id)) {
        bookmarkedIds = bookmarkedIds.filter(item => item !== id);
    } else {
        bookmarkedIds.push(id);
    }

    localStorage.setItem(
        "bookmarks",
        JSON.stringify(bookmarkedIds)
    );

    updateBookmarkButtons();
    renderBookmarks();
});

// UPDATE BOOKMARK BUTTON TEXT

function updateBookmarkButtons() {
    resourceList.querySelectorAll(".bookmark-btn").forEach(button => {
        const id = String(button.dataset.id);

        button.textContent = bookmarkedIds.includes(id)
            ? "★ Saved"
            : "☆ Bookmark";
    });
}

// RENDER BOOKMARKS

function renderBookmarks() {
    const savedResources = allResources.filter(resource =>
        bookmarkedIds.includes(String(resource.id))
    );

    if (savedResources.length === 0) {
        bookmarkList.innerHTML =
            "<p>No bookmarks saved yet.</p>";
        return;
    }

    bookmarkList.innerHTML = savedResources.map(resource => `
        <article class="resource-card">

            <div>
                <h3>${resource.title}</h3>
                <p>
                    Semester ${resource.semester}
                    • ${resource.category}
                </p>
            </div>

            <button class="remove-bookmark"
                data-id="${resource.id}">
                Remove
            </button>

        </article>
    `).join("");
}

// REMOVE BOOKMARK

bookmarkList.addEventListener("click", event => {
    const button = event.target.closest(".remove-bookmark");

    if (!button) return;

    const id = String(button.dataset.id);

    bookmarkedIds = bookmarkedIds.filter(item => item !== id);

    localStorage.setItem(
        "bookmarks",
        JSON.stringify(bookmarkedIds)
    );

    updateBookmarkButtons();
    renderBookmarks();
});

// START APPLICATION

loadResources();