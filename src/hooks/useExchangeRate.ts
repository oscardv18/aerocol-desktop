import { useState, useEffect } from "react";
import { getDb } from "../lib/db";

export function useExchangeRate() {
  const [rate, setRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRate = async () => {
      try {
        // 1. Try to fetch from API
        const response = await fetch(
          "https://ve.dolarapi.com/v1/dolares/oficial"
        );
        if (response.ok) {
          const data = await response.json();
          const newRate = data.promedio; // Assuming 'promedio' is the field, or 'venta'
          // dolarapi.com/v1/dolares/oficial returns: { compra: number, venta: number, promedio: number, ... }
          // We'll use 'promedio' or 'venta'. Let's use 'promedio' for now.

          if (newRate) {
            setRate(newRate);
            // await saveRateToSettings(newRate); // Temporarily disable to debug DB locking
            setLoading(false);
            return;
          }
        }
      } catch (error) {
        console.warn("Failed to fetch exchange rate online:", error);
      }

      // 2. If fetch failed, try to read from DB
      try {
        const db = await getDb();
        const result = await db.select<{ value: string }[]>(
          "SELECT value FROM settings WHERE key = $1",
          ["exchange_rate"]
        );

        if (result.length > 0) {
          setRate(parseFloat(result[0].value));
        } else {
          // 3. If DB is empty, ask user
          const manualRate = window.prompt(
            "No se pudo obtener la tasa del dólar. Por favor ingrese la tasa actual:"
          );
          if (manualRate) {
            const parsedRate = parseFloat(manualRate);
            if (!isNaN(parsedRate)) {
              setRate(parsedRate);
              await saveRateToSettings(parsedRate);
            }
          }
        }
      } catch (dbError) {
        console.error("Database error:", dbError);
      } finally {
        setLoading(false);
      }
    };

    fetchRate();
  }, []);

  const saveRateToSettings = async (value: number) => {
    try {
      const db = await getDb();
      // Check if exists to decide INSERT or UPDATE, or use INSERT OR REPLACE
      await db.execute(
        "INSERT OR REPLACE INTO settings (key, value) VALUES ($1, $2)",
        ["exchange_rate", value.toString()]
      );
    } catch (error) {
      console.error("Failed to save rate to settings:", error);
    }
  };

  return { rate, loading };
}
