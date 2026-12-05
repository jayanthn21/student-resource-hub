const express = require("express");

const app = express();

const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.static("."));

// Test route
app.get("/api", (req, res) => {
    res.json({
        message: "Student Resource Hub Backend is running!"
    });
});

// Resources API
app.get("/api/resources", (req, res) => {
    const resources = [
        {
            id: 1,
            title: "Engineering Mathematics",
            semester: 2,
            category: "Notes",
            format: "PDF"
        },
        {
            id: 2,
            title: "Programming in C",
            semester: 1,
            category: "Papers",
            format: "Previous Paper"
        },
        {
            id: 3,
            title: "Computer Programming Lab",
            semester: 1,
            category: "Labs",
            format: "Lab Manual"
        }
    ];

    res.json(resources);
});
// Start server
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});