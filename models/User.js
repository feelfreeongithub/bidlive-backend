const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters long"],
      maxlength: [50, "Name cannot be more than 50 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters long"],
      select: false, // Do not return password by default when querying users
    },
    role: {
      type: String,
      enum: {
        values: ["bidder", "seller", "admin"], //only these values are allowed
        message: "Role must be bidder, seller or admin",
      },
      default: "bidder",
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

//Hash the password before saving the user to the database
userSchema.pre("save", async function () {
  //async function (not an arrow function) because we need this, which points to the user being saved. Arrow functions don't have their own this.
  if (!this.isModified("password")) return; // Only hash the password if it has been modified (or is new)

  const salt = await bcrypt.genSalt(10); //Salt: random data added before hashing, so two users with the same password get different hashes.
  this.password = await bcrypt.hash(this.password, salt);
});

// Check if the entered password matches the hashed one

userSchema.methods.comparePassword= async function(enteredPassword){
return bcrypt.compare(enteredPassword, this.password)
}


module.exports = mongoose.model("User", userSchema);
