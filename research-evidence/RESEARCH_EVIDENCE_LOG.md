# Behavioural API Visualiser --- Research Evidence Log

Updated: 12 November 2026


## Folder structure

-   `01-database-directory/` --- Supabase schema, directory UI, database
    editor and type-directory observations.
-   `02-type-hierarchy/` --- hierarchy and visualiser type nodes,
    selectors, and edit-dialog examples.
-   `03-subtyping-tests/` --- send/receive refinement and subtype test
    evidence.
-   `04-choice-tests/` --- reserved for external/internal choice test
    evidence.
-   `05-recursion-tests/` --- reserved for recursion test evidence.
-   `06-diagnostics/` --- browser console errors, environment issues and
    project organisation.

## Test record --- observed evidence

### A. Shared type directory

-   Browser console reported `Shared type directory loaded: Array(33)`
    and `Shared types are ready. Starting visualiser.`
-   The console table showed 33 type entries with category and parent
    information.
-   Examples visible in the console included
    `BoundedIntegerTest -> int`, `BoundedDecimalTest -> number`,
    `BoundedStringTest -> string`, and `PositiveInt -> int`.
-   A console test reported:
    -   `int <: number` --- `true`
    -   `BoundedIntegerTest <: int` --- `true`
    -   `BoundedIntegerTest <: number` --- `true`
    -   `number <: int` --- `false`
-   Evidence:
    `01-database-directory/DB-01_shared-directory-and-subtype-console.png`.

### B. Type hierarchy and visualiser integration

-   Recovered screenshots show directory and type-selector views,
    visualiser nodes for database-defined types, and edit dialogs.
-   These demonstrate UI state and examples, but the screenshots alone
    do not prove that every database type is parsed and checked
    correctly.
-   Evidence: files prefixed `DB-` and `HIER-` in folders 01 and 02.

### C. Send/receive refinement checks

-   Recovered screenshots show examples where changing an action's type
    is rejected by the validation dialog.
-   Relevant intended variance rules in the test notes:
    -   Send action: proposed replacement type must be a subtype of the
        original send type.
    -   Receive action: proposed replacement type must be a supertype of
        the original receive type.
-   The earlier visible examples include a rejected send refinement and
    rejected receive refinements. Treat each screenshot as evidence for
    its particular case only.
-   Evidence: `03-subtyping-tests/`.

### D. Choice and recursion tests recorded in session notes

The following manual checks were recorded earlier in the project
session: - External choice: an additional branch accepted; a missing
required branch rejected. - Internal choice: fewer branches accepted; an
unsupported extra branch rejected. - Recursive send covariance and
receive contravariance. - Recursive termination mismatch rejected. -
Recursive action mismatch rejected. - Equivalent recursive structures
accepted. - Nested recursion inside external choice: compatible case
accepted; incompatible send case rejected.

**Important:** the original individual screenshots for these choice and
recursion checks have not yet been positively identified in the
recovered batch. Folders 04 and 05 remain reserved until those original
images are found or the tests are rerun and captured.

### E. Current parser integration issue --- 12 November 2026

The newly uploaded screenshot shows: - `Shared type directory loaded`
with 33 entries. - `Shared types are ready. Starting visualiser.` -
Cloudflare Turnstile network requests blocked by the browser's Content
Security Policy on `localhost`. - A console test
`parser.parseValueType("BoundedIntegerTest")` throws
`TypeError: Cannot read properties of undefined (reading 'replace')` at
`script.js:4`. This is a real issue to investigate before claiming
database-defined custom types are fully supported by the parser. The
screenshot does not show the source code at line 4, so the exact cause
is not established here. - Evidence:
`06-diagnostics/DIAG-03_database-types-loaded-parser-undefined-replace-error.png`.

## Evidence quality and next steps

1.  Preserve original screenshots; use copies with descriptive filenames
    in this evidence folder.
2.  For each test, record ID, date, exact specification/input, expected
    result, actual result, pass/fail, code commit/version, and
    screenshot filename.
3.  Capture the input specification and the corresponding
    visualiser/output together where possible.
4.  For console tests, include the command and full output, not only the
    final boolean.
5.  Do not include secrets, API keys, access tokens, or personal
    information in dissertation screenshots.
6.  Re-run the choice and recursion tests with clear evidence and add
    them to folders 04 and 05.
7.  Fix and retest parser handling of database-defined types before
    marking dynamic type integration complete.
