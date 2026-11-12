/* Behavioural subtyping UI:
   choice-branch editing, dynamic data-type editing and syntax conversion.
*/

document.addEventListener("DOMContentLoaded", function () {

    // --------------------------------------------------
    // 1. Styling for the visual type hierarchy
    // --------------------------------------------------

    const hierarchyStyle = document.createElement("style");

    hierarchyStyle.textContent = `
        .type-hierarchy-tree {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
            gap: 14px;
            align-items: start;
            margin: 16px 0;
        }

        .type-tree-item {
            min-width: 0;
        }

        .type-tree-label {
            display: inline-flex;
            align-items: center;
            max-width: 100%;
            padding: 7px 11px;
            border: 1px solid #b9c8dd;
            border-radius: 8px;
            background: #eef4ff;
            color: #17365d;
            font-weight: 650;
            font-size: 14px;
            overflow-wrap: anywhere;
            box-shadow: 0 1px 2px rgba(0,0,0,.04);
        }

        .type-tree-children {
            margin: 8px 0 0 12px;
            padding: 4px 0 2px 14px;
            border-left: 2px solid #cbd5e1;
            display: flex;
            flex-direction: column;
            gap: 8px;
        }

        .type-tree-children > .type-tree-item {
            position: relative;
        }

        .type-tree-children > .type-tree-item:before {
            content: "";
            position: absolute;
            left: -14px;
            top: 17px;
            width: 12px;
            border-top: 2px solid #cbd5e1;
        }

        .type-hierarchy-note {
            margin-top: 16px;
            padding: 12px;
            background: #f8fafc;
            border-left: 4px solid #94a3b8;
            border-radius: 5px;
            font-size: 13px;
            line-height: 1.5;
        }

        @media (max-width: 600px) {
            .type-hierarchy-tree {
                grid-template-columns: 1fr;
            }
        }
    `;

    document.head.appendChild(hierarchyStyle);

    const visualisation = document.getElementById("visualisation");


    // --------------------------------------------------
    // 2. Get type options dynamically from Supabase
    // --------------------------------------------------

    function getTypeOptions() {

        const types = window.typeDirectory?.types || [];

        return types
            .map(type => type.name)
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b));
    }


    // --------------------------------------------------
    // 3. Convert an AST node into behavioural syntax
    // --------------------------------------------------

    function syntax(node) {

        if (!node) return "end";

        switch (node.type) {

            case "send":
                return "!" + node.valueType +
                    (node.next ? "." + syntax(node.next) : "");

            case "receive":
                return "?" + node.valueType +
                    (node.next ? "." + syntax(node.next) : "");

            case "end":
                return "end";

            case "reference":
                return node.variable;

            case "recursion":
                return "μ" + node.variable + "." + syntax(node.body);

            case "external-choice":
                return "&{" + node.branches
                    .map(b => b.label + ":" + syntax(b.next))
                    .join(",") + "}";

            case "internal-choice":
                return "⊕{" + node.branches
                    .map(b => b.label + ":" + syntax(b.next))
                    .join(",") + "}";

            default:
                throw new Error("Unknown AST node: " + node.type);
        }
    }


    // --------------------------------------------------
    // 4. Parsing and rendering
    // --------------------------------------------------

    function parse(text) {
        return new Parser(text).parse();
    }


    function rerender() {

        if (window.currentTree && visualisation) {
            new Visualiser(visualisation).render(window.currentTree);
        }

        updateSyntax();
    }


    function updateSyntax() {

        const output = document.getElementById("generatedSyntax");

        if (output) {
            output.value = window.currentTree
                ? syntax(window.currentTree)
                : "";
        }
    }


    // --------------------------------------------------
    // 5. Baseline behavioural validation
    // --------------------------------------------------

    function getBaseline() {

        const original = document.getElementById("originalBehaviour");
        const main = document.getElementById("specInput");

        const text =
            (original && original.value.trim()) ||
            (main && main.value.trim());

        if (!text) {
            throw new Error(
                "Enter the original behaviour/specification first so the proposed change can be checked."
            );
        }

        return parse(text);
    }


    function checkAgainstBaseline(candidate) {

        const checker = new SubtypeChecker();

        const valid = checker.isSubtype(candidate, getBaseline());

        if (!valid) {
            throw new Error(
                "This change violates behavioural subtyping:\n" +
                checker.explain()
            );
        }
    }


    // --------------------------------------------------
    // 6. Button helper
    // --------------------------------------------------

    function button(label, title, handler) {

        const b = document.createElement("button");

        b.type = "button";
        b.textContent = label;
        b.title = title || label;

        b.style.cssText =
            "font-size:12px;font-weight:650;padding:5px 8px;" +
            "border:1px solid #aebbd0;border-radius:5px;" +
            "background:#f7f9fc;color:#24324b;cursor:pointer;" +
            "line-height:1.35;white-space:nowrap;";

        b.addEventListener("click", e => {
            e.stopPropagation();
            handler();
        });

        return b;
    }


    // --------------------------------------------------
    // 7. Custom in-page dialogs
    // --------------------------------------------------

    function showDialog({
        title,
        description = "",
        fields = [],
        submitText = "Save",
        danger = false,
        onSubmit
    }) {

        const overlay = document.createElement("div");

        overlay.className = "behaviour-modal-overlay";

        overlay.style.cssText =
            "position:fixed;inset:0;background:rgba(15,23,42,.52);" +
            "z-index:99999;display:flex;align-items:center;" +
            "justify-content:center;padding:18px;";

        const panel = document.createElement("div");

        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-modal", "true");
        panel.setAttribute("aria-label", title);

        panel.style.cssText =
            "width:min(500px,100%);max-height:90vh;overflow:auto;" +
            "background:#fff;color:#172033;border-radius:12px;" +
            "padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.28);";

        const heading = document.createElement("h2");

        heading.textContent = title;

        heading.style.cssText =
            "margin:0 0 8px;font-size:20px;color:#172033;";

        panel.appendChild(heading);

        if (description) {

            const desc = document.createElement("p");

            desc.textContent = description;

            desc.style.cssText =
                "margin:0 0 16px;color:#5260;line-height:1.5;";

            panel.appendChild(desc);
        }

        const controls = {};

        fields.forEach(field => {

            const wrap = document.createElement("div");

            wrap.style.cssText = "margin:12px 0;";

            const label = document.createElement("label");

            label.textContent = field.label;

            label.style.cssText =
                "display:block;font-weight:650;margin-bottom:6px;color:#24324b;";

            wrap.appendChild(label);

            let input;

            if (field.options) {

                input = document.createElement("select");

                field.options.forEach(option => {

                    const opt = document.createElement("option");

                    opt.value = option;
                    opt.textContent = option;

                    input.appendChild(opt);
                });

            } else if (field.multiline) {

                input = document.createElement("textarea");

                input.rows = field.rows || 4;
                input.value = field.value || "";

            } else {

                input = document.createElement("input");

                input.type = field.type || "text";
                input.value = field.value || "";
            }

            input.value = field.value == null
                ? (field.options ? field.options[0] || "" : "")
                : field.value;

            input.style.cssText =
                "box-sizing:border-box;width:100%;padding:10px 11px;" +
                "border:1px solid #c7cfdb;border-radius:7px;" +
                "background:#fff;color:#172033;font:inherit;";

            if (field.placeholder) {
                input.placeholder = field.placeholder;
            }

            label.htmlFor = "behaviour-field-" + field.name;
            input.id = label.htmlFor;

            wrap.appendChild(input);
            panel.appendChild(wrap);

            controls[field.name] = input;
        });

        const error = document.createElement("div");

        error.setAttribute("role", "alert");

        error.style.cssText =
            "display:none;white-space:pre-wrap;margin:12px 0;" +
            "padding:10px 12px;border-radius:7px;background:#fff0f0;" +
            "color:#9b1c1c;border:1px solid #f2b8b8;line-height:1.45;";

        panel.appendChild(error);

        const actions = document.createElement("div");

        actions.style.cssText =
            "display:flex;justify-content:flex-end;gap:8px;margin-top:18px;";

        const cancel = document.createElement("button");

        cancel.type = "button";
        cancel.textContent = "Cancel";
        cancel.className = "secondary";

        cancel.style.cssText =
            "padding:9px 14px;border:1px solid #cbd4e1;" +
            "border-radius:7px;background:#f7f9fc;color:#24324b;" +
            "font:inherit;cursor:pointer;";

        const submit = document.createElement("button");

        submit.type = "button";
        submit.textContent = submitText;

        submit.style.cssText =
            `padding:9px 14px;border:1px solid ${
                danger ? "#b91c1c" : "#244fc4"
            };border-radius:7px;background:${
                danger ? "#b91c1c" : "#244fc4"
            };color:#fff;font:inherit;font-weight:650;cursor:pointer;`;

        function close() {

            document.removeEventListener("keydown", onKey);

            overlay.remove();
        }


        function onKey(event) {

            if (event.key === "Escape") {
                close();
            }

            if (
                event.key === "Enter" &&
                !event.shiftKey &&
                event.target.tagName !== "TEXTAREA"
            ) {
                event.preventDefault();
                submit.click();
            }
        }


        cancel.addEventListener("click", close);


        submit.addEventListener("click", () => {

            try {

                const values = Object.fromEntries(
                    Object.entries(controls).map(([key, value]) => [
                        key,
                        value.value.trim()
                    ])
                );

                const message = onSubmit(values, close);

                if (message) {
                    error.textContent = message;
                    error.style.display = "block";
                }

            } catch (e) {

                error.textContent = e && e.message ? e.message : String(e);

                error.style.display = "block";
            }
        });


        overlay.addEventListener("click", e => {

            if (e.target === overlay) {
                close();
            }
        });


        actions.append(cancel, submit);

        panel.appendChild(actions);
        overlay.appendChild(panel);

        document.body.appendChild(overlay);

        document.addEventListener("keydown", onKey);

        const first = Object.values(controls)[0];

        if (first) {
            first.focus();
        }
    }


    // --------------------------------------------------
    // 8. Edit data types and add choice branches
    // --------------------------------------------------

    function addControls(element, node) {

        const controls = document.createElement("div");

        controls.className = "node-controls";

        controls.style.cssText =
            "margin-top:8px;display:flex;gap:5px;" +
            "justify-content:center;flex-wrap:wrap;";


        // Data type editing
        if (node.type === "send" || node.type === "receive") {

            controls.appendChild(
                button(
                    "✏ Edit type",
                    "Change only the data type of this action",

                    function () {

                        const typeOptions = getTypeOptions();

                        if (typeOptions.length === 0) {

                            showDialog({
                                title: "Types unavailable",
                                description:
                                    "The shared type directory has not loaded. Please refresh the type directory and try again.",
                                fields: [],
                                submitText: "Close",
                                onSubmit: (_values, close) => {
                                    close();
                                    return "";
                                }
                            });

                            return;
                        }

                        // Keep the current type selectable if it is not
                        // currently present in the shared directory.
                        if (!typeOptions.includes(node.valueType)) {
                            typeOptions.push(node.valueType);
                            typeOptions.sort((a, b) => a.localeCompare(b));
                        }

                        showDialog({

                            title: "Edit data type",

                            description:
                                `${node.type === "send" ? "Send" : "Receive"} action: ` +
                                "choose a type, then the prototype checks whether " +
                                "the entire behaviour remains a valid subtype of the original.",

                            fields: [{
                                name: "valueType",
                                label: "Data type",
                                options: typeOptions,
                                value: node.valueType
                            }],

                            submitText: "Validate and save",

                            onSubmit: (values, close) => {

                                const oldType = node.valueType;

                                node.valueType = values.valueType;

                                try {

                                    checkAgainstBaseline(window.currentTree);

                                    close();

                                    rerender();

                                    return "";

                                } catch (error) {

                                    node.valueType = oldType;

                                    const direction = node.type === "send"
                                        ? "For a send action, the proposed type must be a subtype of the original send type."
                                        : "For a receive action, the proposed type must be a supertype of the original receive type (receive is contravariant).";

                                    return (
                                        "Change rejected — the behaviour is not a valid refinement.\n" +
                                        direction +
                                        "\n\nReason: " + error.message +
                                        "\n\nChoose a compatible type or cancel."
                                    );
                                }
                            }
                        });
                    }
                )
            );
        }


        // Add choice branches
        if (
            node.type === "external-choice" ||
            node.type === "internal-choice"
        ) {

            controls.appendChild(
                button(
                    "＋ Add branch",
                    "Add a branch to this choice",

                    function () {

                        showDialog({

                            title: "Add choice branch",

                            description:
                                `Add a branch to this ${
                                    node.type === "external-choice"
                                        ? "external (&)"
                                        : "internal (⊕)"
                                } choice. The branch is kept only if the complete behaviour passes the subtype check.`,

                            fields: [
                                {
                                    name: "label",
                                    label: "Branch label",
                                    value: "newBranch"
                                },
                                {
                                    name: "behaviour",
                                    label: "Branch behaviour",
                                    value: "end",
                                    multiline: true,
                                    rows: 3,
                                    placeholder: "For example: end or !int.end"
                                }
                            ],

                            submitText: "Validate and add",

                            onSubmit: (values, close) => {

                                const label = values.label;

                                if (!/^[A-Za-z0-9_-]+$/.test(label)) {
                                    return "Use letters, numbers, underscore or hyphen for the branch label.";
                                }

                                if (node.branches.some(b => b.label === label)) {
                                    return "That branch label already exists. Choose a unique label.";
                                }

                                let behaviour;

                                try {

                                    behaviour = parse(values.behaviour);

                                } catch (error) {

                                    return (
                                        "The branch behaviour could not be parsed. Check the syntax.\n\n" +
                                        error.message
                                    );
                                }

                                node.branches.push({
                                    label,
                                    next: behaviour
                                });

                                try {

                                    checkAgainstBaseline(window.currentTree);

                                    close();

                                    rerender();

                                    return "";

                                } catch (error) {

                                    node.branches.pop();

                                    return (
                                        "Branch was not added because it violates behavioural subtyping.\n\n" +
                                        "Reason: " + error.message +
                                        "\n\nChange the branch behaviour or cancel."
                                    );
                                }
                            }
                        });
                    }
                )
            );
        }


        if (controls.childNodes.length) {
            element.appendChild(controls);
        }
    }


    // --------------------------------------------------
    // 9. Delete choice branches
    // --------------------------------------------------

    function addBranchControls(element, choiceNode, branch) {

        const controls = document.createElement("div");

        controls.className = "branch-controls";

        controls.style.cssText =
            "display:flex;justify-content:center;margin:3px 0 6px;";

        controls.appendChild(
            button(
                "🗑 Delete branch",
                "Delete this choice branch if subtyping remains valid",

                function () {

                    if (choiceNode.branches.length <= 1) {

                        showDialog({

                            title: "Cannot delete branch",

                            description:
                                "A choice must contain at least one branch. Add another branch before deleting this one.",

                            fields: [],

                            submitText: "Close",

                            onSubmit: (_values, close) => {
                                close();
                                return "";
                            }
                        });

                        return;
                    }


                    showDialog({

                        title: "Delete choice branch?",

                        description:
                            `Delete branch “${branch.label}”? This change will be rejected if the resulting behaviour is not a valid subtype of the original.`,

                        fields: [],

                        submitText: "Delete branch",

                        danger: true,

                        onSubmit: (_values, close) => {

                            const index = choiceNode.branches.indexOf(branch);

                            if (index < 0) {
                                close();
                                return "";
                            }

                            choiceNode.branches.splice(index, 1);

                            try {

                                checkAgainstBaseline(window.currentTree);

                                rerender();

                                close();

                                return "";

                            } catch (error) {

                                choiceNode.branches.splice(index, 0, branch);

                                return (
                                    "Branch was not deleted because it violates behavioural subtyping.\n\n" +
                                    "Reason: " + error.message
                                );
                            }
                        }
                    });
                }
            )
        );

        element.appendChild(controls);
    }


    // --------------------------------------------------
    // 10. Make editing controls available to the visualiser
    // --------------------------------------------------

    window.BehaviourEditor = {
        addControls,
        addBranchControls,
        rerender,
        astToSyntax: syntax
    };

    window.astToSyntax = syntax;


    // --------------------------------------------------
    // 11. Refinement tools section
    // --------------------------------------------------

    const section = document.createElement("section");

    section.className = "card";

    section.style.cssText =
        "margin-top:20px;padding:20px;border:1px solid #ddd;" +
        "border-radius:10px;background:#fff;";

    section.innerHTML = `
        <h2>Refinement Tools</h2>

        <p>
            Add/delete choice branches or edit only the data type of a
            send/receive action. Every proposed change is checked against
            the original behaviour before it is kept.
        </p>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0;">

            <button id="convertSyntaxBtn" type="button">
                Visualisation → Syntax
            </button>

            <button id="checkVisualSubtypeBtn" type="button">
                Check Current Refinement
            </button>

            <button id="showLatticeBtn" type="button" class="secondary">
                Show Type Hierarchy
            </button>

        </div>

        <label for="generatedSyntax">
            <strong>Generated behavioural syntax</strong>
        </label>

        <textarea
            id="generatedSyntax"
            rows="4"
            readonly
            placeholder="Generated syntax will appear here..."
        ></textarea>

        <div
            id="latticePanel"
            style="display:none;margin-top:15px;padding:15px;border:1px solid #ddd;border-radius:8px;"
        >

            <h3>Shared Type Hierarchy</h3>

            <p>
                Read from top to bottom: a child type is more specific
                than its parent. This hierarchy is generated from the
                shared type directory and its stored relationships.
            </p>

            <div
                id="latticeTree"
                class="type-hierarchy-tree"
                role="tree"
                aria-label="Shared type hierarchy"
            ></div>

            <p class="type-hierarchy-note">
                <strong>Research note:</strong>
                the displayed hierarchy represents the relationships
                currently stored in the shared type directory. The
                prototype does not automatically prove arbitrary
                semantic subtype relationships or validate actual
                payload values.
            </p>

        </div>

        <div
            id="visualCheckResult"
            class="subtype-result"
            style="margin-top:15px;"
        ></div>
    `;


    if (visualisation && visualisation.parentElement) {
        visualisation.parentElement.after(section);
    } else {
        document.body.appendChild(section);
    }


    // --------------------------------------------------
    // 12. Generate syntax from current visualisation
    // --------------------------------------------------

    const output = section.querySelector("#generatedSyntax");

    const result = section.querySelector("#visualCheckResult");


    section.querySelector("#convertSyntaxBtn").addEventListener(
        "click",

        function () {

            try {

                updateSyntax();

                if (!output.value) {
                    throw new Error("No visual behaviour is currently loaded.");
                }

                result.className = "subtype-result success";

                result.textContent =
                    "Syntax generated from the current AST.";

            } catch (error) {

                result.className = "subtype-result failure";

                result.textContent = error.message;
            }
        }
    );


    // --------------------------------------------------
    // 13. Build hierarchy from Supabase relationships
    // --------------------------------------------------

    section.querySelector("#showLatticeBtn").addEventListener(
        "click",

        function () {

            const panel = section.querySelector("#latticePanel");

            const tree = section.querySelector("#latticeTree");

            const opening = panel.style.display === "none";

            panel.style.display = opening ? "block" : "none";

            if (!opening) return;


            // Get the latest loaded shared types.
            const types = window.typeDirectory?.types || [];

            tree.replaceChildren();


            if (types.length === 0) {

                tree.textContent =
                    "No shared types are loaded. Please refresh the type directory.";

                return;
            }


            // Map type IDs to type names.
            const nameById = new Map(
                types.map(type => [type.id, type.name])
            );


            // Create a hierarchy using database relationships.
            const hierarchy = {};

            for (const type of types) {

                hierarchy[type.name] = (type.relationships || [])
                    .map(parentId => nameById.get(parentId))
                    .filter(Boolean);
            }


            // Build a parent-to-children mapping.
            const children = {};

            for (const [type, parents] of Object.entries(hierarchy)) {

                for (const parent of parents) {

                    if (!children[parent]) {
                        children[parent] = [];
                    }

                    if (!children[parent].includes(type)) {
                        children[parent].push(type);
                    }
                }
            }


            Object.values(children).forEach(items => {
                items.sort((a, b) => a.localeCompare(b));
            });


            // Recursively create each hierarchy node.
            function makeBranch(type, path = new Set()) {

                const item = document.createElement("div");

                item.className = "type-tree-item";

                item.setAttribute("role", "treeitem");


                const label = document.createElement("div");

                label.className = "type-tree-label";

                label.textContent = type;

                item.appendChild(label);


                // Prevent infinite recursion if a cycle exists.
                if (children[type] && !path.has(type)) {

                    const nextPath = new Set(path);

                    nextPath.add(type);

                    const nested = document.createElement("div");

                    nested.className = "type-tree-children";

                    nested.setAttribute("role", "group");


                    children[type].forEach(child => {
                        nested.appendChild(makeBranch(child, nextPath));
                    });

                    item.appendChild(nested);
                }

                return item;
            }


            // Root types have no parent.
            const roots = Object.entries(hierarchy)

                .filter(([, parents]) => parents.length === 0)

                .map(([type]) => type)

                .sort((a, b) => a.localeCompare(b));


            if (roots.length === 0) {

                tree.textContent =
                    "No root types found. Check the stored type relationships for cycles.";

                return;
            }


            roots.forEach(root => {
                tree.appendChild(makeBranch(root));
            });
        }
    );


    // --------------------------------------------------
    // 14. Check current behaviour against original
    // --------------------------------------------------

    section.querySelector("#checkVisualSubtypeBtn").addEventListener(
        "click",

        function () {

            try {

                if (!window.currentTree) {
                    throw new Error("No visual behaviour is loaded.");
                }

                checkAgainstBaseline(window.currentTree);

                result.className = "subtype-result success";

                result.textContent =
                    "Valid refinement: the current behaviour is a subtype of the original.";

            } catch (error) {

                result.className = "subtype-result failure";

                result.textContent = error.message;
            }
        }
    );


    // --------------------------------------------------
    // 15. Update generated syntax when Visualise is clicked
    // --------------------------------------------------

    const mainButton = document.getElementById("visualiseBtn");

    if (mainButton) {

        mainButton.addEventListener(
            "click",
            () => setTimeout(updateSyntax, 0)
        );
    }


    // Initial syntax update.
    updateSyntax();

});