

/* =========================================================
   VISUALISER
========================================================= */

class Visualiser {

    constructor(container) {

        this.container = container;
    }


    render(root) {

        this.container.innerHTML = "";


        const tree =
            document.createElement("div");

        tree.className = "tree";


        const column =
            document.createElement("div");

        column.className =
            "behaviour-column";


        this.renderNode(
            root,
            column
        );


        tree.appendChild(column);

        this.container.appendChild(tree);
    }


    renderNode(node, parent) {

        if (!node) {
            return;
        }


        /* SEND */

        if (node.type === "send") {

            this.addNode(
                parent,
                "! " + node.valueType,
                "Send " + node.valueType,
                "send",
                node
            );


            if (node.next) {

                this.addArrow(parent);

                this.renderNode(
                    node.next,
                    parent
                );
            }


            return;
        }


        /* RECEIVE */

        if (node.type === "receive") {

            this.addNode(
                parent,
                "? " + node.valueType,
                "Receive " + node.valueType,
                "receive",
                node
            );


            if (node.next) {

                this.addArrow(parent);

                this.renderNode(
                    node.next,
                    parent
                );
            }


            return;
        }


        /* END */

        if (node.type === "end") {

            this.addNode(
                parent,
                "END",
                "Termination",
                "end",
                node
            );

            return;
        }


        /* CHOICE */

        if (
            node.type === "external-choice" ||
            node.type === "internal-choice"
        ) {

            this.renderChoice(
                node,
                parent
            );

            return;
        }


        /* RECURSION */

        if (node.type === "recursion") {

            this.renderRecursion(
                node,
                parent
            );

            return;
        }


        /* REFERENCE */

        if (node.type === "reference") {

            this.renderReference(
                node,
                parent
            );

            return;
        }
    }


    /* =====================================================
       NODE
    ===================================================== */

    addNode(
        parent,
        label,
        description,
        cssClass,
        astNode = null
    ) {

        const node =
            document.createElement("div");

        node.className =
            `node ${cssClass}`;


        const labelElement =
            document.createElement("div");

        labelElement.className =
            "node-label";

        labelElement.textContent =
            label;


        const descriptionElement =
            document.createElement("div");

        descriptionElement.className =
            "node-description";

        descriptionElement.textContent =
            description;


        node.appendChild(
            labelElement
        );

        node.appendChild(
            descriptionElement
        );

        // Editor controls are added by subtype-ui.js when available.
        if (astNode && window.BehaviourEditor) {
            window.BehaviourEditor.addControls(node, astNode);
        }

        parent.appendChild(node);
    }


    /* =====================================================
       ARROW
    ===================================================== */

    addArrow(parent) {

        const arrow =
            document.createElement("div");

        arrow.className =
            "arrow";

        arrow.textContent =
            "↓";


        parent.appendChild(
            arrow
        );
    }


    /* =====================================================
       CHOICE
    ===================================================== */

    renderChoice(node, parent) {

        const external =
            node.type === "external-choice";


        const choiceNode =
            document.createElement("div");


        choiceNode.className =
            external
                ? "node external-choice"
                : "node internal-choice";


        const label =
            document.createElement("div");

        label.className =
            "node-label";


        label.textContent =
            external
                ? "& CHOICE"
                : "⊕ CHOICE";


        const description =
            document.createElement("div");

        description.className =
            "node-description";


        description.textContent =
            external
                ? "External Choice"
                : "Internal Choice";


        choiceNode.appendChild(label);

        choiceNode.appendChild(description);

        if (window.BehaviourEditor) {
            window.BehaviourEditor.addControls(choiceNode, node);
        }

        parent.appendChild(choiceNode);


        const branches =
            document.createElement("div");

        branches.className =
            "choice-container";


        for (const branch of node.branches) {

            const branchElement =
                document.createElement("div");

            branchElement.className =
                "branch";


            const branchLabel =
                document.createElement("div");

            branchLabel.className =
                "branch-label";

            branchLabel.textContent =
                branch.label;


            branchElement.appendChild(
                branchLabel
            );

            // Branch-level delete control; branch operations are handled separately
            // from editing ordinary action nodes.
            if (window.BehaviourEditor && typeof window.BehaviourEditor.addBranchControls === "function") {
                window.BehaviourEditor.addBranchControls(branchElement, node, branch);
            }

            const line =
                document.createElement("div");

            line.className =
                "branch-line";


            branchElement.appendChild(
                line
            );


            const behaviour =
                document.createElement("div");

            behaviour.className =
                "behaviour-column";


            this.renderNode(
                branch.next,
                behaviour
            );


            branchElement.appendChild(
                behaviour
            );


            branches.appendChild(
                branchElement
            );
        }


        parent.appendChild(
            branches
        );
    }


    /* =====================================================
       RECURSION
    ===================================================== */

    renderRecursion(node, parent) {

        const container =
            document.createElement("div");


        container.className =
            "recursion-container";


        const recursionNode =
            document.createElement("div");


        recursionNode.className =
            "node recursion";


        const label =
            document.createElement("div");

        label.className =
            "node-label";

        label.textContent =
            "μ" + node.variable;


        const description =
            document.createElement("div");

        description.className =
            "node-description";

        description.textContent =
            "Recursion Definition";


        recursionNode.appendChild(label);

        recursionNode.appendChild(description);

        if (window.BehaviourEditor) {
            window.BehaviourEditor.addControls(recursionNode, node);
        }


        container.appendChild(
            recursionNode
        );


        this.addArrow(container);


        /*
         * Render body.
         */

        this.renderNode(
            node.body,
            container
        );


        parent.appendChild(
            container
        );
    }


    /* =====================================================
       REFERENCE
    ===================================================== */

    renderReference(node, parent) {

        const reference =
            document.createElement("div");


        reference.className =
            "node reference";


        const label =
            document.createElement("div");

        label.className =
            "node-label";

        label.textContent =
            node.variable + " ↻";


        const description =
            document.createElement("div");

        description.className =
            "node-description";

        description.textContent =
            "Recursion Reference";


        reference.appendChild(label);

        reference.appendChild(description);


        parent.appendChild(
            reference
        );


        const arrow =
            document.createElement("div");

        arrow.className =
            "recursion-arrow";


        arrow.textContent =
            "↩ back to μ" +
            node.variable;


        parent.appendChild(
            arrow
        );
    }
}


/* =========================================================
   APPLICATION
========================================================= */

// Current AST used by the editor and syntax converter.
let currentTree = null;
window.currentTree = null;

const specInput =
    document.getElementById("specInput");

const visualiseBtn =
    document.getElementById("visualiseBtn");

const clearBtn =
    document.getElementById("clearBtn");

const visualisation =
    document.getElementById("visualisation");

const errorSection =
    document.getElementById("errorSection");

const errorMessage =
    document.getElementById("errorMessage");

const status =
    document.getElementById("status");


/* =========================================================
   VISUALISE
========================================================= */


async function visualise() {
    const specification = specInput.value.trim();

    errorSection.classList.remove("show");

    if (!specification) {
        showError("Please enter a specification.");
        return;
    }

    try {
        status.textContent = "Loading shared types...";

        // Wait until the Supabase directory is ready.
        if (!window.typeDirectory) {
            throw new Error("Shared type directory is unavailable.");
        }

        await window.typeDirectory.ready();

        if (!window.typeDirectory.loaded) {
            throw new Error(
                "Shared types could not be loaded. Please refresh and try again."
            );
        }

        // Parse using dynamically registered types.
        const parser = new Parser(specification);
        const tree = parser.parse();

        currentTree = tree;
        window.currentTree = tree;

        const visualiser = new Visualiser(visualisation);
        visualiser.render(tree);

        status.textContent = "✓ Valid specification";

    } catch (error) {
        console.error("Visualisation failed:", error);

        showError(error.message);

        status.textContent = "✗ Invalid specification";

        visualisation.innerHTML = `
            <div class="empty-message">
                Unable to visualise specification.
            </div>
        `;
    }
}


/* =========================================================
   ERROR
========================================================= */

function showError(message) {

    errorMessage.textContent =
        message;

    errorSection.classList.add(
        "show"
    );
}


/* =========================================================
   BUTTONS
========================================================= */

visualiseBtn.addEventListener(
    "click",
    visualise
);


clearBtn.addEventListener(
    "click",
    function () {

        specInput.value = "";
        currentTree = null;
        window.currentTree = null;

        visualisation.innerHTML = `
            <div class="empty-message">
                Enter a specification and click
                <strong>Visualise</strong>.
            </div>
        `;

        status.textContent = "";

        errorSection.classList.remove(
            "show"
        );
    }
);


/* =========================================================
   EXAMPLES
========================================================= */

document
    .querySelectorAll(".example-btn")
    .forEach(button => {

        button.addEventListener(
            "click",
            function () {

                specInput.value =
                    this.dataset.example;

                visualise();
            }
        );
    });


/* =========================================================
   START
========================================================= */

/* =========================================================
   START — WAIT FOR SUPABASE TYPES
========================================================= */

window.addEventListener("type-directory-loaded", function () {
    console.log("Shared types are ready. Starting visualiser.");

    visualise();
}, { once: true });