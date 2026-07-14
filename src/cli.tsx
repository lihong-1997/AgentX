#!/usr/bin/env bun
import {render} from "ink";
import App from "./App";

const instance = render(<App />);
await instance.waitUntilExit();
