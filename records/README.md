# Raw data

[← Start page](../README.md)

Most figures and all diagrams are calculated from these files. Times are in UTC. Only a few details come from other sources:

- the numbers of lines: counted in the source code of this repository
- the checks by hand and the long-term simulation: from their output, see [Tests](../docs/tests.md)
- the results on GitHub: from the logs of the run, see [the first run](../docs/ci.md#the-first-run)
- the number of packages checked: from the output of `bun audit`
- research and design: from the [reports](../docs/review-rounds.md#the-rounds)

| File | Content |
|---|---|
| [runtimes.json](runtimes.json) | Runtime, thinking time, level and tokens of the main session and of every agent |
| [tests.json](tests.json) | Every test of the last complete run with its result. The total number of checks is one higher than the sum of the tests, because `states` contains one check outside the single tests |
| [test-runs.json](test-runs.json) | All recorded test runs during the development, four of them from the log of the first run on GitHub. `time` is the moment in which the result was recorded. `null` stands where the output was cut off. The number of checks varies by a few from run to run, because some tests keep looking until something happens |
| [mutation-tests.json](mutation-tests.json) | All built-in mistakes, and which test noticed them |
| [findings.json](findings.json) | All findings of the review rounds with severity and verdict. `null` means that no second agent checked the finding. It was accepted as justified |
