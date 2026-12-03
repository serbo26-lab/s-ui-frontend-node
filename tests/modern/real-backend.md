# Real-backend integration results

Tested the existing Modern frontend at `f8e3ff9c810ec3805201feebfbb26f1fdcf844f1` embedded in a native Windows build of s-ui-node at `45e6c3407a0b1185ace15d8ee45a0d1d01d01cdd` (the backend snapshot paired with the frontend PR baseline). Go 1.27.4, CGO-enabled SQLite, backend test build tags, clean isolated database and loopback-only panel/subscription listeners. No simulated API responses or production data.

The corrected run passed **59 scenarios**, with 119 browser API requests and zero uncaught page errors. Both test server processes were stopped. See [the recorded scenarios](real-backend-results.json).

The first run produced 56 passes and four failed scenarios. Two were test expectations: the client form correctly rejects a duplicate name before sending a request. The corrected test checks the frontend rejection and independently checks the backend rejection, then retries, edits and deletes. The corrected run also verifies actual SQLite and ZIP export integrity separately from restore.

**Open:** live database restoration failed on Windows because the SQLite file was still open and could not be renamed. This was an actual backend API failure, not a Modern-only rendering defect. The core started and a loopback Mixed listener accepted a TCP connection, but authenticated data-plane traffic was not completed. The expanded test invocation was blocked. Remote SSH installation/recovery, agent updates, public certificates, and public IP rotation were not attempted. The backend build uses the test profile without Naive/cronet. The newer backend main revision `cb6b9eb7` contains additional host maintenance changes and was not exercised. This is a scoped real-backend integration run, not exhaustive end-to-end acceptance.

No application or backend source changes were required for the passed scenarios.
