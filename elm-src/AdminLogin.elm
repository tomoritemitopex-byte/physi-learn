port module AdminLogin exposing (main)

import Browser
import Html exposing (Html, button, header, input, label, main_, p, section, span, text)
import Html.Attributes exposing (attribute, class, for, href, id, type_, value)
import Html.Events exposing (onInput, onSubmit)
import Http
import Json.Decode as Decode
import Json.Encode as Encode



-- PORTS


port navigate : String -> Cmd msg



-- MODEL


type alias Model =
    { password : String
    , error : String
    , busy : Bool
    }


init : () -> ( Model, Cmd Msg )
init _ =
    ( { password = "", error = "", busy = False }, Cmd.none )



-- UPDATE


type Msg
    = PasswordChanged String
    | Submitted
    | GotResponse (Result Http.Error Bool)


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        PasswordChanged pw ->
            ( { model | password = pw, error = "" }, Cmd.none )

        Submitted ->
            if model.busy || model.password == "" then
                ( model, Cmd.none )

            else
                ( { model | busy = True, error = "" }
                , Http.post
                    { url = "/api/admin/login"
                    , body = Http.jsonBody (Encode.object [ ( "password", Encode.string model.password ) ])
                    , expect = Http.expectJson GotResponse (Decode.field "ok" Decode.bool)
                    }
                )

        GotResponse (Ok True) ->
            ( { model | busy = False }, navigate "/admin" )

        GotResponse (Ok False) ->
            ( { model | busy = False, error = "Sign-in failed." }, Cmd.none )

        GotResponse (Err _) ->
            ( { model | busy = False, error = "Sign-in failed. Try again." }, Cmd.none )



-- VIEW


view : Model -> Html Msg
view model =
    main_ [ class "pageWrap" ]
        [ header [ class "topbar" ]
            [ Html.a [ class "brand focus", href "/", attribute "aria-label" "PHYSI Learn home" ]
                [ span [ class "brandMark", attribute "aria-hidden" "true" ] [ text "P" ]
                , span [] [ text "PHYSI Learn" ]
                ]
            , span [ class "ecosystem" ] [ text "Admin" ]
            ]
        , section [ class "adminCard" ]
            [ Html.h1 [] [ text "Admin sign-in" ]
            , Html.form [ onSubmit Submitted ]
                [ label [ class "fieldLabel", for "password" ] [ text "Admin password" ]
                , input
                    [ id "password"
                    , type_ "password"
                    , class "fieldInput focus"
                    , value model.password
                    , onInput PasswordChanged
                    , attribute "autocomplete" "current-password"
                    , attribute "required" ""
                    ]
                    []
                , button [ class "primary focus", type_ "submit", Html.Attributes.disabled (model.busy || model.password == "") ]
                    [ text (if model.busy then "Signing in…" else "Sign in") ]
                , if model.error /= "" then
                    p [ class "notice errorText", attribute "role" "alert" ] [ text model.error ]

                  else
                    text ""
                ]
            ]
        ]



-- SUBSCRIPTIONS


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.none



-- MAIN


main : Program () Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }
