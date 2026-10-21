import { cva, type VariantProps } from "class-variance-authority"

export const formVariants = cva("", {
  variants: {},
  defaultVariants: {},
})

export type FormVariants = VariantProps<typeof formVariants>