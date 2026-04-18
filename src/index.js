import express from "express";
import morgan from "morgan";
import "dotenv/config";


const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(morgan("dev"));

// Routes

//Root

app.get("/", (req, res) => {
  res.json({ message: "API is running" });
})

// Health check
app.get("/health", (req, res) => {
    res.status(200).json({
        status: "UP",
        timestamp: new Date()
    });
});

app.get("/users", (req, res) => {
    const users = [
        { id: 1, name: "Gerard"},
        {id: 2, name: "Cloud & Devops Engineer"}
    ];
    res.json(users);
})

// Start server
app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running ${PORT}`)
})



