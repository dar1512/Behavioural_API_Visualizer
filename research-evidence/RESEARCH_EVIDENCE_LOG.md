# Behavioural API Visualiser -- Research Evidence Log

**Last updated:** 12 November 2026

## 1. Evidence folder structure

The project evidence is organised into the following folders:

-   `01-database-directory/` -- Supabase schema, shared directory,
    database editor and directory interface.
-   `02-type-hierarchy/` -- type hierarchy, visualiser nodes, selectors
    and editing dialogs.
-   `03-subtyping-tests/` -- send and receive refinement checks.
-   `04-choice-tests/` -- reserved for external and internal choice test
    evidence.
-   `05-recursion-tests/` -- reserved for recursion test evidence.
-   `06-diagnostics/` -- browser console messages, environment issues
    and project organisation.
-   `07-production-submission/` -- evidence from the live production
    submission and database verification.

The screenshots are retained as evidence of individual observations. A
screenshot should only be used to support the test or behaviour that it
actually shows.

## 2. Shared type directory

The application loads its type information from the Supabase database
rather than relying only on a hardcoded list.

During an earlier browser test, the console reported:

``` text
Shared type directory loaded: Array(33)
Shared types are ready. Starting visualiser.
```

The directory contained primitive and custom types. Examples included:

-   `BoundedIntegerTest` with base type `int`
-   `BoundedDecimalTest` with base type `number`
-   `BoundedStringTest` with base type `string`
-   `PositiveInt` with base type `int`

A console test recorded these subtype results:

  Subtype check                       Result
  -------------------------------- ---------
  `int <: number`                     `true`
  `BoundedIntegerTest <: int`         `true`
  `BoundedIntegerTest <: number`      `true`
  `number <: int`                    `false`

**Evidence:**
`01-database-directory/DB-01_shared-directory-and-subtype-console.png`

The live production test on 12 November 2026 loaded 34 shared types
after a new type was submitted successfully.

## 3. Type hierarchy and visualiser

The recovered screenshots show the shared directory and type-selector
interface, visualiser nodes using database-defined types, and
type-editing dialogs.

These screenshots demonstrate the interface and the examples shown at
the time. They do not, by themselves, establish that every possible
database-defined type is parsed or checked correctly.

**Evidence:** screenshots prefixed `DB-` in `01-database-directory/` and
`HIER-` in `02-type-hierarchy/`.

## 4. Send and receive refinement checks

The recovered screenshots include cases where a proposed change to an
action's data type is rejected by the validation interface.

The subtype rules used in these checks are:

-   **Send:** the proposed replacement type must be a subtype of the
    original send type.
-   **Receive:** the proposed replacement type must be a supertype of
    the original receive type.

The screenshots provide evidence for the individual cases shown. They
should not be treated as proof of every possible send or receive
combination.

**Evidence:** `03-subtyping-tests/`

## 5. Choice and recursion checks

The following manual checks were recorded during development:

-   External choice: an additional branch was accepted; a missing
    required branch was rejected.
-   Internal choice: a subtype with fewer branches was accepted; an
    unsupported additional branch was rejected.
-   Recursive send covariance and receive contravariance were checked.
-   A recursive termination mismatch was rejected.
-   A recursive action mismatch was rejected.
-   Equivalent recursive structures were accepted.
-   A nested recursion case inside an external choice was accepted when
    compatible and rejected when the send action was incompatible.

The original screenshots for these individual checks have not yet been
positively identified in the recovered evidence. Folders
`04-choice-tests/` and `05-recursion-tests/` are therefore still
reserved. These checks should be rerun and captured before screenshots
are added as supporting evidence.

## 6. Automated tests

Vitest was added to the project to provide repeatable tests for the
parser and subtype checker.

On 12 November 2026, the following command was run:

``` bash
npm test
```

The output reported:

``` text
✓ tests/parser.test.js (7 tests)
✓ tests/subtype-checker.test.js (10 tests)

Test Files  2 passed (2)
Tests       17 passed (17)
```

The parser tests cover send and receive actions, external and internal
choice, recursion references, undefined recursion references and empty
specifications.

The subtype checker tests cover refinement relationships, send
covariance, receive contravariance, external and internal choice branch
inclusion, and incompatible termination behaviour.

**Result:** 17 tests passed across two test files.

This result applies to the test cases currently written. It does not
establish that all possible inputs or edge cases have been tested.

## 7. Production deployment and submission test

On 12 November 2026, commit `acc8336` was pushed to the `main` branch.
Vercel showed the deployment for this commit as **Ready** in the
Production environment.

The live application was opened at:

`https://behavioural-api-visualizer.vercel.app/`

The browser console reported that the shared type directory loaded with
33 entries and that the visualiser started. The recursive example
displayed a valid specification.

### 7.1 Turnstile and successful submission

The Cloudflare Turnstile widget displayed a green success indicator. A
new type was then submitted through the live form with these values:

  Field         Value
  ------------- -------------------------------------------
  Type name     `LiveSubmissionCheck20261112`
  Description   `Production submission flow verification`
  Base type     `int`
  Minimum       `0`
  Maximum       `50`

The application displayed:

``` text
LiveSubmissionCheck20261112 was successfully added to the shared directory.
```

The shared directory count increased from 33 to 34.

### 7.2 Duplicate-name validation

The same type name was submitted again. The application rejected the
duplicate and displayed:

``` text
A type with this name already exists.
```

No additional type was created. The directory continued to show 34
types.

### 7.3 Invalid range validation

A submission was attempted with the following values:

  Field       Value
  ----------- ----------------------------
  Type name   `InvalidRangeTest20261112`
  Base type   `int`
  Minimum     `50`
  Maximum     `10`

The application rejected the range and displayed:

``` text
Minimum cannot be greater than maximum.
```

The directory continued to show 34 types.

### 7.4 Database verification

The successful submission was checked in the Supabase Table Editor.

The `public.types` table contained one record named
`LiveSubmissionCheck20261112`. Its category was `custom`, and its
creation time was 12 November 2026 at approximately 07:37 UTC.

The associated row in `public.type_definitions` had the same type ID and
contained:

``` json
{
  "base": "int",
  "kind": "refinement",
  "constraints": {
    "maximum": 50,
    "minimum": 0
  }
}
```

The corresponding row in `public.type_relationships` used the same type
ID as `subtype_id`. Its `supertype_id` matched the ID of the primitive
`int` type. The relationship was created at the same time as the type
and definition.

These checks confirm that the successful submission was stored as a type
record, a refinement definition and a subtype relationship.

**Production evidence files:**

-   `PROD-01_successful-type-submission.png`
-   `PROD-02_refinement-definition-verified.png`
-   `PROD-03_subtype-relationship-verified.png`

These screenshots should be stored in `07-production-submission/`.

## 8. Localhost submission and automated regression tests

### 8.1 Localhost submission test

On 12 November 2026, the submission form was tested on localhost.

Cloudflare Turnstile displayed a successful verification state. The following type was submitted:

- Type name: `LocalTurnstileTest20261112`
- Base type: `int`
- Minimum: `0`
- Maximum: not specified

The application displayed a successful submission message, and the shared directory refreshed with 35 types.

This confirms that the tested localhost submission flow worked despite the CSP warnings visible in the browser console.

**Evidence:** `05-local-submission/LOCAL-01_successful-turnstile-submission.png`

### 8.2 Automated regression tests

The automated test suite was run on 12 November 2026 using:

```bash
npm test
```

The results were:

| Test suite | Tests | Result |
|---|---:|---|
| Parser | 7 | Passed |
| Subtype Checker | 10 | Passed |
| Total | 17 | Passed |

Both test files completed successfully, with no failed tests. The reported execution time was 222 ms.

These tests cover the cases currently implemented in the test suite; further edge-case testing is still required.

**Evidence:** `07-automated-tests/TEST-01_parser-and-subtype-checker-17-tests-passed.png`

## 9. Browser diagnostics

The browser console showed Content Security Policy (CSP) errors
involving requests to Cloudflare challenge resources and `data:`
connections. An OTS font parsing warning was also visible.

The Turnstile widget nevertheless displayed a successful verification
state during the production submission test, and the submission was
accepted. The console warnings should still be investigated,
particularly to establish which resources are being blocked and whether
they affect other browsers or environments.

An earlier localhost diagnostic screenshot recorded a parser error when
testing a database-defined type:

``` text
TypeError: Cannot read properties of undefined (reading 'replace')
```

The source of that error was not established from the screenshot. Since
then, the parser was separated into `parser.js`, browser loading was
checked, and the automated parser tests passed. The recursive example
also rendered successfully in the live deployment. The earlier
diagnostic should remain in the evidence folder as a record of the issue
observed at that stage, rather than being presented as the current
application status.

**Evidence:** `06-diagnostics/`

## 10. Evidence handling and further work

For each new test, record:

1.  Test identifier and date.
2.  Exact input or behavioural specification.
3.  Expected result.
4.  Actual result.
5.  Pass or fail.
6.  Code commit or deployed version.
7.  Screenshot filename.

Where possible, capture the input and the resulting visualisation or
validation message in the same screenshot. For console tests, retain the
command and complete output.

Original screenshots should be preserved. Descriptive filenames should
be used for copies placed in the evidence folders. Screenshots should
not contain API keys, access tokens, passwords or personal information.

The following work remains:

-   Rerun and capture the external and internal choice tests for
    `04-choice-tests/`.
-   Rerun and capture the recursion tests for `05-recursion-tests/`.
-   Investigate the remaining CSP and font warnings.
-   Continue testing parser behaviour with a wider range of
    database-defined types.
-   Keep the automated test suite updated when parser or subtype-checker
    behaviour changes.
