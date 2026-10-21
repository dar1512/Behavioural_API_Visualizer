Behavioural API Visualiser — expanded base-type hierarchy update

Files in this ZIP form a complete replacement project. Extract the ZIP into a new folder and open index.html.

What's included
- Expanded base-type hierarchy shared by the parser, type selector and subtype checker.
- Data-type editing remains restricted to send/receive action nodes.
- Add/delete controls remain restricted to choice branches.
- Every proposed edit/add/delete is checked against the original behaviour and invalid changes are rolled back.
- In-page JavaScript dialogs are used instead of browser prompt/alert/confirm dialogs.
- The Show Type Hierarchy panel lists the direct subtype edges used by the checker.

Numeric relationships
- int ≤ decimal ≤ number
- integer ≤ decimal ≤ number
- float/double/percentage ≤ decimal
This is the prototype's chosen hierarchy: decimal is treated as a broad numeric type that includes integers. The precise numeric relationship should be confirmed with the supervisor.

Other example relationships
- email, url, uuid, phone, nonEmptyString, char, identifier, currencyCode, postalCode, ipv4, dateString, base64 and jsonText ≤ string
- isoDateTime ≤ dateString ≤ string
- list ≤ array; map/record ≤ object
- array/object/number/string/boolean/null are JSON-compatible in this simplified model
- date/time/datetime/timestamp/duration are temporal types
- unit is separate from null

Important research caveats
- This is an extensible subtype hierarchy, not yet a mathematically complete lattice with formally specified joins and meets.
- It does not validate actual values at runtime (for example, whether an email string is valid or whether a positiveInt is positive).
- The session-behaviour checker implements a simplified local session-type subtyping relation. Its external/internal choice rules are the standard width-subtyping pattern; it should not be described as a direct implementation of Laura Bocchi et al.'s asynchronous multiparty subtyping algorithm. See the paper “Abstract Subtyping for Asynchronous Multiparty Sessions” (CONCUR 2025) and discuss scope with the supervisor.
- Test before use and keep a backup of your current project.

Suggested checks
1. Original !number.end -> candidate !decimal.end should pass (send covariance).
2. Original !int.end -> candidate !decimal.end should fail (decimal is not a subtype of int).
3. Original ?int.end -> candidate ?decimal.end should pass (receive contravariance).
4. Original !string.end -> candidate !email.end should pass.
5. Original !email.end -> candidate !string.end should fail.
6. Use choices like &{a:end,b:end} and ⊕{a:end,b:end}; removing a required external branch should fail, while adding an unsupported internal branch should fail.
