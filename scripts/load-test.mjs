#!/usr/bin/env node
/**
 * Script de prueba de carga para 21 usuarios concurrentes (7 socios x 3) — MQ-09, MQ-10, MQ-11.
 * Uso: LOAD_TEST_URL=https://tu-dominio.com node scripts/load-test.mjs
 */
const baseUrl = (process.env.LOAD_TEST_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const concurrency = Number(process.env.LOAD_TEST_USERS || 21);
const rounds = Number(process.env.LOAD_TEST_ROUNDS || 5);

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

async function run() {
  const latencies = [];
  let errors5xx = 0;

  for (let r = 0; r < rounds; r++) {
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        const start = performance.now();
        try {
          const res = await fetch(`${baseUrl}/api/health`);
          if (res.status >= 500) errors5xx++;
        } catch {
          errors5xx++;
        } finally {
          latencies.push(performance.now() - start);
        }
      }),
    );
  }

  latencies.sort((a, b) => a - b);
  const p50 = Number(percentile(latencies, 50).toFixed(2));
  const p95 = Number(percentile(latencies, 95).toFixed(2));
  const total = latencies.length;

  console.log(JSON.stringify({ baseUrl, concurrency, rounds, total, p50Ms: p50, p95Ms: p95, errors5xx }, null, 2));
  if (errors5xx > 0 || p95 > 500) {
    process.exitCode = 1;
  }
}

run();
