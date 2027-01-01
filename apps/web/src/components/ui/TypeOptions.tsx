import { PROJECT_TYPE_GROUPS, PROJECT_TYPE_LABELS } from "@briefready/shared";

/** All kinds of project, grouped so that the long list is easy to read. */
export const TypeOptions = () => PROJECT_TYPE_GROUPS.map(([title, types]) => (
  <optgroup key={title} label={title}>
    {types.map((type) => <option key={type} value={type}>{PROJECT_TYPE_LABELS[type]}</option>)}
  </optgroup>
));
