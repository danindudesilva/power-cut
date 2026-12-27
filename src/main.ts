import { strings } from "./strings";

// Placeholder page until the playable loop (milestone 2).
const heading = document.createElement("h1");
heading.textContent = strings.title;
document.querySelector("#app")!.append(heading);
document.title = strings.title;
