import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

export const errorRate = new Rate("aegis_errors");
export const ingestLatency = new Trend("aegis_ingest_ms");

export const options = {
  scenarios: {
    sdk_steady_load: {
      executor: "constant-arrival-rate",
      rate: Number(__ENV.TARGET_RPS || 25),
      timeUnit: "1s",
      duration: __ENV.DURATION || "2m",
      preAllocatedVUs: 20,
      maxVUs: 100,
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<250"],
    aegis_errors: ["rate<0.01"],
  },
};

const BASE_URL = __ENV.AEGIS_BACKEND_URL || "http://localhost:8000";
const API_KEY = __ENV.AEGIS_API_KEY || "aegis_load_test_key";

export function setup() {
  const res = http.post(`${BASE_URL}/api/sdk/auth`, null, {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });
  check(res, { "auth 200": (r) => r.status === 200 });
  return { token: res.json("sdk_token") };
}

export default function (data) {
  const execId = `k6-${__VU}-${__ITER}-${Date.now()}`;
  const headers = {
    Authorization: `Bearer ${data.token}`,
    "Content-Type": "application/json",
    "Idempotency-Key": execId,
  };

  const ingestRes = http.post(
    `${BASE_URL}/api/sdk/executions`,
    JSON.stringify({ context: { execution_id: execId }, status: "SUCCESS" }),
    { headers }
  );
  ingestLatency.add(ingestRes.timings.duration);
  const ok = check(ingestRes, {
    "ingest 200/201": (r) => r.status === 200 || r.status === 201,
  });
  errorRate.add(!ok);

  // Duplicate retry check (must be idempotent)
  const retryRes = http.post(
    `${BASE_URL}/api/sdk/executions`,
    JSON.stringify({ context: { execution_id: execId }, status: "SUCCESS" }),
    { headers }
  );
  check(retryRes, { "dedupe 200": (r) => r.status === 200 });

  sleep(0.1);
}
