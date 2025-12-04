// បង្កើតឯកសារនេះជាមួយព័ត៌មានគម្រោង Firebase របស់អ្នក
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// ជំនួស 'YOUR_...' ទាំងអស់ដោយព័ត៌មានពិតពីគម្រោង Firebase របស់អ្នក
const firebaseConfig = {
 apiKey: "AIzaSyALeKQLcGRpmLPpTsgQ05SDXqWFCJXzQSQ",
  authDomain: "cafestore-49a3c.firebaseapp.com",
  projectId: "cafestore-49a3c",
  storageBucket: "cafestore-49a3c.firebasestorage.app",
  messagingSenderId: "901371742952",
  appId: "1:901371742952:web:0458f9aff7a50540d3975d",
  measurementId: "G-D8H06JXLZD"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const auth = getAuth(app);
export const db = getFirestore(app); // Firestore Database

export default app;

