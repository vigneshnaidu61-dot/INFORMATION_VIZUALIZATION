import './app.css'
import App from './App.svelte'
import { mount } from "svelte";

const app = mount(App, {
  target: document.getElementById('app'),
  props: { name: "Firstname Lastname", assignment_number: "03" }
})

export default app
