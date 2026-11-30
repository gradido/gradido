import { OptInType } from 'shared'
import { registerEnumType } from 'type-graphql'

registerEnumType(OptInType, {
  name: 'OptInType', // this one is mandatory
  description: 'Type of the email optin', // this one is optional
})
