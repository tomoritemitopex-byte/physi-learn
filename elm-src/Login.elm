port module Login exposing (main)

import Browser
import Html exposing (Html, button, div, header, input, label, main_, p, section, span, text)
import Html.Attributes exposing (attribute, class, for, href, id, maxlength, placeholder, type_, value)
import Html.Events exposing (onInput)
import Http
import Json.Decode as Decode
import Json.Encode as Encode


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> init
        , view = view
        , update = update
        , subscriptions = \_ -> Sub.none
        }


port navigateHome : () -> Cmd msg



-- MODEL


type Mode
    = SignIn
    | SignUp


type alias Model =
    { mode : Mode
    , email : String
    , password : String
    , displayName : String
    , classLevel : String
    , department : String
    , busy : Bool
    , error : String
    }


init : ( Model, Cmd Msg )
init =
    ( { mode = SignIn
      , email = ""
      , password = ""
      , displayName = ""
      , classLevel = ""
      , department = ""
      , busy = False
      , error = ""
      }
    , Cmd.none
    )



-- UPDATE


type Msg
    = SetMode Mode
    | SetEmail String
    | SetPassword String
    | SetDisplayName String
    | SetClassLevel String
    | SetDepartment String
    | Submit
    | GotResult (Result Http.Error AuthResult)


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        SetMode mode ->
            ( { model | mode = mode, error = "" }, Cmd.none )

        SetEmail v ->
            ( { model | email = v }, Cmd.none )

        SetPassword v ->
            ( { model | password = v }, Cmd.none )

        SetDisplayName v ->
            ( { model | displayName = v }, Cmd.none )

        SetClassLevel v ->
            ( { model | classLevel = v }, Cmd.none )

        SetDepartment v ->
            ( { model | department = v }, Cmd.none )

        Submit ->
            ( { model | busy = True, error = "" }
            , Http.post
                { url =
                    if model.mode == SignIn then
                        "/api/auth/login"

                    else
                        "/api/auth/signup"
                , body =
                    Http.jsonBody
                        (if model.mode == SignIn then
                            Encode.object
                                [ ( "email", Encode.string model.email )
                                , ( "password", Encode.string model.password )
                                ]

                         else
                            Encode.object
                                [ ( "email", Encode.string model.email )
                                , ( "password", Encode.string model.password )
                                , ( "displayName", Encode.string model.displayName )
                                , ( "classLevel", Encode.string model.classLevel )
                                , ( "department", Encode.string model.department )
                                ]
                        )
                , expect = Http.expectJson GotResult resultDecoder
                }
            )

        GotResult result ->
            case result of
                Err _ ->
                    ( { model | busy = False, error = "Could not reach the server — check your connection and try again." }
                    , Cmd.none
                    )

                Ok payload ->
                    if payload.ok then
                        ( { model | busy = False }, navigateHome () )

                    else
                        ( { model | busy = False, error = payload.error }, Cmd.none )


type alias AuthResult =
    { ok : Bool
    , error : String
    }


resultDecoder : Decode.Decoder AuthResult
resultDecoder =
    Decode.map2 AuthResult
        (Decode.field "ok" Decode.bool)
        (Decode.map (Maybe.withDefault "Something went wrong — try again.") (Decode.maybe (Decode.field "error" Decode.string)))



-- VIEW


view : Model -> Html Msg
view model =
    main_ [ class "pageWrap" ]
        [ header [ class "topbar" ]
            [ a0 [ class "brand focus", href "/" ]
                [ span [ class "brandMark" ] [ text "P" ]
                , span [] [ text "PHYSI Learn" ]
                ]
            , span [ class "ecosystem" ] [ text "Learner account" ]
            ]
        , section [ class "lessonHead" ]
            [ Html.h1 [] [ text (if model.mode == SignIn then "Welcome back." else "Keep your progress.") ]
            ]
        , section [ class "stageCard authCard" ]
            [ authToggle model
            , if model.mode == SignUp then signUpFields model else text ""
            , label [ class "fieldLabel", for "email" ] [ text "Email" ]
            , input
                [ id "email"
                , type_ "email"
                , attribute "autocomplete" "email"
                , class "fieldInput focus slim"
                , value model.email
                , onInput SetEmail
                , placeholder "you@school.ng"
                ]
                []
            , label [ class "fieldLabel", for "password" ] [ text "Password" ]
            , input
                [ id "password"
                , type_ "password"
                , attribute "autocomplete"
                    (if model.mode == SignIn then
                        "current-password"

                     else
                        "new-password"
                    )
                , class "fieldInput focus slim"
                , value model.password
                , onInput SetPassword
                , placeholder
                    (if model.mode == SignUp then
                        "At least 8 characters"

                     else
                        "Your password"
                    )
                ]
                []
            , button
                [ class "primary focus slim"
                , type_ "button"
                , Html.Events.onClick Submit
                , Html.Attributes.disabled (model.busy || String.trim model.email == "" || model.password == "")
                ]
                [ text
                    (if model.busy then
                        "Working…"

                     else if model.mode == SignIn then
                        "Sign in"

                     else
                        "Create account"
                    )
                ]
            , if model.error /= "" then
                p [ attribute "role" "alert", class "notice" ] [ text model.error ]

              else
                text ""
            , p [ class "notice" ]
                [ text "Reading lessons never needs an account. Signing in keeps your progress, streaks and future artifacts safe across devices." ]
            ]
        ]


a0 : List (Html.Attribute Msg) -> List (Html Msg) -> Html Msg
a0 =
    Html.a


authToggle : Model -> Html Msg
authToggle model =
    div [ class "authToggle", attribute "role" "tablist", attribute "aria-label" "Account mode" ]
        [ tabButton model SignIn "Sign in"
        , tabButton model SignUp "Create account"
        ]


tabButton : Model -> Mode -> String -> Html Msg
tabButton model mode label_ =
    button
        [ type_ "button"
        , attribute "role" "tab"
        , attribute "aria-selected"
            (if model.mode == mode then
                "true"

             else
                "false"
            )
        , class
            ("authTab "
                ++ (if model.mode == mode then
                        "current"

                    else
                        ""
                   )
            )
        , Html.Events.onClick (SetMode mode)
        ]
        [ text label_ ]


signUpFields : Model -> Html Msg
signUpFields model =
    Html.div []
        [ label [ class "fieldLabel", for "displayName" ] [ text "Display name" ]
        , input
            [ id "displayName"
            , class "fieldInput focus slim"
            , value model.displayName
            , onInput SetDisplayName
            , placeholder "e.g. Tomori"
            , maxlength 40
            ]
            []
        , div [ class "authRow" ]
            [ span [ class "authField" ]
                [ label [ class "fieldLabel", for "classLevel" ] [ text "Class" ]
                , input
                    [ id "classLevel"
                    , class "fieldInput focus slim"
                    , value model.classLevel
                    , onInput SetClassLevel
                    , placeholder "SS2"
                    , maxlength 20
                    ]
                    []
                ]
            , span [ class "authField" ]
                [ label [ class "fieldLabel", for "department" ] [ text "Department" ]
                , input
                    [ id "department"
                    , class "fieldInput focus slim"
                    , value model.department
                    , onInput SetDepartment
                    , placeholder "Science"
                    , maxlength 40
                    ]
                    []
                ]
            ]
        ]
