import { useState, useEffect } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db, auth } from "../firebase/config";

export const useInventory = () => {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!auth?.currentUser || !db) return;

    const appId = typeof __app_id !== "undefined" ? __app_id : "default-app-id";
    const inventoryRef = collection(db, `artifacts/${appId}/public/data/inventory`);

    const unsubscribe = onSnapshot(
      inventoryRef,
      (snapshot) => {
        const items = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            stock: parseFloat(data.stock) || 0,
            minLevel: parseFloat(data.minLevel) || 0,
            cost: parseFloat(data.cost) || 0,
          };
        });
        setInventory(items);
        setLoading(false);
      },
      (err) => {
        console.error("Inventory Snapshot Error:", err);
        setError("មិនអាចផ្ទុកទិន្នន័យឃ្លាំងបានទេ។");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  return { inventory, loading, error };
};
