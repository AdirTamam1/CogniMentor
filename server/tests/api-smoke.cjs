const assert = require("node:assert/strict");
const axios = require("axios");
const app = require("../dist/app").default;

let server;
let baseUrl;
let failures = 0;

async function withServer(run) {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;

  try {
    await run();
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`PASS - ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL - ${name}`);
    console.error(error);
  }
}

async function main() {
  await withServer(async () => {
    await runTest("GET / returns a healthy server response", async () => {
      const response = await axios.get(`${baseUrl}/`);
      assert.equal(response.status, 200);
      assert.equal(response.data.ok, true);
      assert.equal(response.data.message, "Cognimentor server");
    });

    await runTest("POST /exercises/generate rejects missing session and step", async () => {
      try {
        await axios.post(`${baseUrl}/exercises/generate`, {});
        assert.fail("Request should fail");
      } catch (error) {
        assert.equal(error.response.status, 400);
        assert.match(error.response.data.error, /session and step must be numbers/i);
      }
    });

    await runTest("POST /exercises/upload-from-image rejects requests without an image", async () => {
      try {
        await axios.post(`${baseUrl}/exercises/upload-from-image`);
        assert.fail("Request should fail");
      } catch (error) {
        assert.equal(error.response.status, 400);
        assert.match(error.response.data.error, /no image file uploaded/i);
      }
    });

    await runTest("POST /exercises/upload-from-image rejects non-PNG uploads", async () => {
      const formData = new FormData();
      formData.append(
        "image",
        new Blob(["not-a-png"], { type: "text/plain" }),
        "fake.txt",
      );

      try {
        await axios.post(`${baseUrl}/exercises/upload-from-image`, formData);
        assert.fail("Request should fail");
      } catch (error) {
        assert.equal(error.response.status, 400);
        assert.match(error.response.data.error, /must be a png image/i);
      }
    });
  });

  if (failures > 0) {
    process.exitCode = 1;
    console.error(`Smoke tests finished with ${failures} failure(s).`);
    return;
  }

  console.log("All 4 API smoke tests passed.");
}

main().catch((error) => {
  console.error("Smoke test runner crashed.");
  console.error(error);
  process.exitCode = 1;
});
