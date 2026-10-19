/* Behavioural subtyping UI: choice-branch editing, data-type editing and syntax conversion. */
document.addEventListener("DOMContentLoaded", function () {
    const visualisation = document.getElementById("visualisation");
    const TYPE_OPTIONS = ["int", "integer", "number", "decimal", "string", "email", "url", "boolean", "unit", "null", "array", "object"];

    function escapeHTML(value) {
        return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");
    }
    function parse(text) { return new Parser(text).parse(); }
    function syntax(node) {
        if (!node) return "end";
        switch (node.type) {
            case "send": return "!" + node.valueType + (node.next ? "." + syntax(node.next) : "");
            case "receive": return "?" + node.valueType + (node.next ? "." + syntax(node.next) : "");
            case "end": return "end";
            case "reference": return node.variable;
            case "recursion": return "μ" + node.variable + "." + syntax(node.body);
            case "external-choice": return "&{" + node.branches.map(b => b.label + ":" + syntax(b.next)).join(",") + "}";
            case "internal-choice": return "⊕{" + node.branches.map(b => b.label + ":" + syntax(b.next)).join(",") + "}";
            default: throw new Error("Unknown AST node: " + node.type);
        }
    }
    function rerender() {
        if (window.currentTree && visualisation) new Visualiser(visualisation).render(window.currentTree);
        updateSyntax();
    }
    function updateSyntax() {
        const output = document.getElementById("generatedSyntax");
        if (output) output.value = window.currentTree ? syntax(window.currentTree) : "";
    }
    function getBaseline() {
        const original = document.getElementById("originalBehaviour");
        const main = document.getElementById("specInput");
        const text = (original && original.value.trim()) || (main && main.value.trim());
        if (!text) throw new Error("Enter the original behaviour/specification first so the proposed change can be checked.");
        return parse(text);
    }
    function checkAgainstBaseline(candidate) {
        const checker = new SubtypeChecker();
        const valid = checker.isSubtype(candidate, getBaseline());
        if (!valid) throw new Error("This change violates behavioural subtyping:\n" + checker.explain());
    }
    function button(label, title, handler) {
        const b = document.createElement("button");
        b.type = "button"; b.textContent = label; b.title = title || label;
        b.style.cssText = "font-size:11px;padding:3px 7px;border:1px solid #bbb;border-radius:4px;background:#fff;cursor:pointer;";
        b.addEventListener("click", e => { e.stopPropagation(); handler(); });
        return b;
    }
    function addControls(element, node) {
        const controls = document.createElement("div");
        controls.className = "node-controls";
        controls.style.cssText = "margin-top:8px;display:flex;gap:4px;justify-content:center;flex-wrap:wrap;";
        if (node.type === "send" || node.type === "receive") {
            controls.appendChild(button("✏ Edit type", "Change only the data type of this action", function () {
                const proposedType = prompt("Choose a data type:\n" + TYPE_OPTIONS.join(", "), node.valueType);
                if (proposedType === null) return;
                const valueType = proposedType.trim().toLowerCase();
                if (!TYPE_OPTIONS.includes(valueType)) { alert("Unsupported type. Choose one of: " + TYPE_OPTIONS.join(", ")); return; }
                const oldType = node.valueType;
                try {
                    node.valueType = valueType;
                    checkAgainstBaseline(window.currentTree);
                    rerender();
                } catch (error) { node.valueType = oldType; alert(error.message); }
            }));
        }
        if (node.type === "external-choice" || node.type === "internal-choice") {
            controls.appendChild(button("＋ Add branch", "Add a branch to this choice", function () {
                const label = prompt("New branch label:", "newBranch");
                if (label === null) return;
                const cleanLabel = label.trim();
                if (!/^[A-Za-z0-9_-]+$/.test(cleanLabel)) { alert("Use letters, numbers, underscore or hyphen for the branch label."); return; }
                if (node.branches.some(b => b.label === cleanLabel)) { alert("That branch label already exists."); return; }
                const behaviourText = prompt("Behaviour for the new branch:", "end");
                if (behaviourText === null) return;
                try {
                    const behaviour = parse(behaviourText.trim());
                    node.branches.push({ label: cleanLabel, next: behaviour });
                    try { checkAgainstBaseline(window.currentTree); }
                    catch (error) { node.branches.pop(); throw error; }
                    rerender();
                } catch (error) { alert("Branch was not added. " + error.message); }
            }));
        }
        if (controls.childNodes.length) element.appendChild(controls);
    }
    function addBranchControls(element, choiceNode, branch) {
        const controls = document.createElement("div");
        controls.className = "branch-controls";
        controls.style.cssText = "display:flex;justify-content:center;margin:3px 0 6px;";
        controls.appendChild(button("🗑 Delete branch", "Delete this choice branch if subtyping remains valid", function () {
            if (choiceNode.branches.length <= 1) { alert("A choice must contain at least one branch."); return; }
            if (!confirm('Delete branch "' + branch.label + '"?')) return;
            const index = choiceNode.branches.indexOf(branch);
            if (index < 0) return;
            choiceNode.branches.splice(index, 1);
            try { checkAgainstBaseline(window.currentTree); rerender(); }
            catch (error) { choiceNode.branches.splice(index, 0, branch); alert("Branch was not deleted. " + error.message); }
        }));
        element.appendChild(controls);
    }
    window.BehaviourEditor = { addControls, addBranchControls, rerender, astToSyntax: syntax };
    window.astToSyntax = syntax;

    const section = document.createElement("section");
    section.className = "card";
    section.style.cssText = "margin-top:20px;padding:20px;border:1px solid #ddd;border-radius:10px;background:#fff;";
    section.innerHTML = `
        <h2>Refinement Tools</h2>
        <p>Add/delete choice branches or edit only the data type of a send/receive action. Every proposed change is checked against the original behaviour before it is kept.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0;">
          <button id="convertSyntaxBtn" type="button">Visualisation → Syntax</button>
          <button id="checkVisualSubtypeBtn" type="button">Check Current Refinement</button>
          <button id="showLatticeBtn" type="button" class="secondary">Show Type Hierarchy</button>
        </div>
        <label for="generatedSyntax"><strong>Generated behavioural syntax</strong></label>
        <textarea id="generatedSyntax" rows="4" readonly placeholder="Generated syntax will appear here..."></textarea>
        <div id="latticePanel" style="display:none;margin-top:15px;padding:15px;border:1px solid #ddd;border-radius:8px;">
          <h3>Provisional Base Type Hierarchy</h3>
          <p>These are prototype design choices for discussion with the supervisor.</p>
          <pre>Top
├── Number
│   ├── int / integer
│   └── decimal
├── String
│   ├── email
│   └── url
├── boolean
├── array
├── object
├── null
└── unit</pre>
          <p><strong>Subtype edges:</strong> int ≤ number; integer ≤ number; decimal ≤ number; email ≤ string; url ≤ string; each top-level category ≤ Top.</p>
          <p><strong>Note:</strong> email/url are application-level string refinements. The hierarchy is provisional and can be adjusted after supervisor feedback.</p>
        </div>
        <div id="visualCheckResult" class="subtype-result" style="margin-top:15px;"></div>`;
    if (visualisation && visualisation.parentElement) visualisation.parentElement.after(section); else document.body.appendChild(section);

    const output = section.querySelector("#generatedSyntax");
    const result = section.querySelector("#visualCheckResult");
    section.querySelector("#convertSyntaxBtn").addEventListener("click", function () {
        try { updateSyntax(); if (!output.value) throw new Error("No visual behaviour is currently loaded."); result.className = "subtype-result success"; result.textContent = "Syntax generated from the current AST."; }
        catch (error) { result.className = "subtype-result failure"; result.textContent = error.message; }
    });
    section.querySelector("#showLatticeBtn").addEventListener("click", function () {
        const panel = section.querySelector("#latticePanel"); panel.style.display = panel.style.display === "none" ? "block" : "none";
    });
    section.querySelector("#checkVisualSubtypeBtn").addEventListener("click", function () {
        try {
            if (!window.currentTree) throw new Error("No visual behaviour is loaded.");
            checkAgainstBaseline(window.currentTree);
            result.className = "subtype-result success"; result.textContent = "Valid refinement: the current behaviour is a subtype of the original.";
        } catch (error) { result.className = "subtype-result failure"; result.textContent = error.message; }
    });
    const mainButton = document.getElementById("visualiseBtn");
    if (mainButton) mainButton.addEventListener("click", () => setTimeout(updateSyntax, 0));
    updateSyntax();
});
