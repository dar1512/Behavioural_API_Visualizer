Behavioural API Visualiser — supervisor-meeting update

Files in this ZIP are replacements for the corresponding files in your project:
- script.js                 <- script-updated.js
- subtype-checker.js        <- subtype-checker-updated.js
- subtype-ui.js             <- subtype-ui-new.js

Keep your existing index.html and style.css. Your script tags should remain in this order:
<script src="script.js"></script>
<script src="subtype-checker.js"></script>
<script src="subtype-ui.js"></script>

What changed:
1. The parser accepts int, integer, number, decimal, string, email, url, boolean, unit, null, array and object.
2. Type editing is available only on send/receive action nodes.
3. Add Branch is available only on external/internal choice nodes.
4. Delete Branch is available on each branch, not on ordinary behaviour boxes.
5. Each proposed edit/add/delete is checked as candidate behaviour <= original specification. Invalid changes are rolled back.
6. Visualisation -> Syntax remains available.
7. The type hierarchy is provisional: int/integer/decimal <= number; email/url <= string; Number, String, boolean, array, object, null and unit <= Top.

Important limitations:
- This is a prototype hierarchy, not a formal hierarchy supplied by your supervisor. Confirm it with her before treating it as final.
- Email and URL are application-level refinements of String. Runtime validation of email/URL values is not implemented.
- The type grammar uses simple names (for example, !email.end). Array/object are placeholders for now; generic element/field types are not implemented.
- Test your current examples before your meeting and keep a backup of your existing files.
