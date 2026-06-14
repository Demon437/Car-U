require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Admin = require("../src/models/Admin");

mongoose.connect(process.env.MONGO_URI);

async function createWhiteAdmin() {
    try {
        // Check if white admin already exists
        const existing = await Admin.findOne({ email: "whiteadmin@.com" });

        if (existing) {
            console.log("⚠️  White admin already exists! Updating role...");
            // Update the role to WHITE_ADMIN
            await Admin.updateOne(
                { email: "whiteadmin@.com" },
                { role: "WHITE_ADMIN" }
            );
            console.log("✅ Role updated to WHITE_ADMIN");
            console.log("Email: whiteadmin@.com");
            console.log("Password: welcome@123");
            process.exit();
            return;
        }

        const hashedPassword = await bcrypt.hash("welcome@123", 10);

        await Admin.create({
            name: "White Admin",
            email: "whiteadmin@.com",
            password: hashedPassword,
            role: "WHITE_ADMIN",
        });

        console.log("✅ White Admin created successfully");
        console.log("Email: whiteadmin@.com");
        console.log("Password: welcome@123");

        process.exit();
    } catch (error) {
        console.error("❌ Error creating white admin:", error.message);
        process.exit(1);
    }
}

createWhiteAdmin();
